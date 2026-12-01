#!/usr/bin/env node
// Update-Teil (Fähnchen) byte-gleich aus dem Datei-Organizer übernehmen und prüfen (Klaus 01.12.2026, Muster Private Akte).
// Die fünf Java-Dateien liegen unverändert unter android/app/src/main/java/de/familyprojekt/dateiorganizer/; das Ziel der App
// (Server-Ordner, öffentlicher Schlüssel, App-Name, Dateiname) steht als Meta-Daten im Manifest.
// NIE von Hand ändern – Verbesserungen im Datei-Organizer, dann hier nachziehen.
//   node tools/native/update-nachziehen.mjs --pruefen
//   node tools/native/update-nachziehen.mjs --quelle ../Datei-Organizer [--commit <ref>]
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), HIER = join(WURZEL, 'android/app/src/main/java/de/familyprojekt/dateiorganizer'), PIN = join(WURZEL, 'tools', 'native', 'update-herkunft.json');
const DATEIEN = ['DoUpdatesPlugin', 'UpdateFeed', 'Json', 'PluginWorker', 'NativeUtil'].map((n) => n + '.java');
const QUELLPFAD = 'android/app/src/main/java/de/familyprojekt/dateiorganizer/';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
export function pruefen() {
  const f = [], pin = existsSync(PIN) ? JSON.parse(readFileSync(PIN, 'utf8')) : null;
  if (!pin) return ['HERKUNFT.json fehlt'];
  for (const d of DATEIEN) { if (!existsSync(join(HIER, d))) f.push('fehlt: ' + d); else if (sha(readFileSync(join(HIER, d))) !== pin.dateien[d]) f.push('von Hand geändert: ' + d); }
  for (const d of readdirSync(HIER)) if (!DATEIEN.includes(d)) f.push('nicht im Pin: ' + d);
  return f;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const quelle = arg('quelle');
  if (!quelle) { const f = pruefen(); if (f.length) { console.error('Update-Teil stimmt NICHT mit dem Pin:\n - ' + f.join('\n - ')); process.exit(1); } console.log('Update-Teil stimmt mit dem Pin überein.'); process.exit(0); }
  const commit = execFileSync('git', ['-C', quelle, 'rev-parse', arg('commit') || 'HEAD'], { encoding: 'utf8' }).trim();
  const dateien = {};
  for (const d of DATEIEN) { const b = execFileSync('git', ['-C', quelle, 'show', `${commit}:${QUELLPFAD}${d}`]); writeFileSync(join(HIER, d), b); dateien[d] = sha(b); }
  writeFileSync(PIN, JSON.stringify({ quelle: 'lausiklauskn-png/Datei-Organizer', pfad: QUELLPFAD, commit, dateien }, null, 1) + '\n');
  console.log('Update-Teil nachgezogen aus Datei-Organizer @ ' + commit.slice(0, 7));
}
