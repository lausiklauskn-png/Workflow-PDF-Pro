#!/usr/bin/env node
// Sprachkern (Whisper auf dem Gerät + gemeinsame Ablage der Modelle) byte-gleich aus dem Küchen-Kern von Mein Rezeptbuch übernehmen.
// Gepflegt wird er dort (kern/oberflaeche/); hier NIE von Hand ändern. Gleich in allen Pro-Apps (Nachtsitzung 01.12.2026).
//   node tools/native/sprachkern-nachziehen.mjs --quelle ../Mein-Rezeptbuch [--commit <ref>]   kopieren + Herkunft pinnen
//   node tools/native/sprachkern-nachziehen.mjs --vorlage ../Mein-Mixarium        Android-Plugin „ModellAblage“ aus der Vorlage erzeugen + pinnen
//   node tools/native/sprachkern-nachziehen.mjs --pruefen                                      prüfen (Rückgabe 1 bei Abweichung)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ZIEL = 'native/sprachkern';
const DATEIEN = ['sprache.mjs', 'spracherkennung.mjs', 'modellablage.mjs'];
const QUELLPFAD = 'kern/oberflaeche/';
const herkunftDatei = join(root, ZIEL, 'HERKUNFT.json');
const PLUGIN = 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ModellAblagePlugin.java', APP_ID = 'de.familyprojekt.workflowpdf.pro';
const VORLAGE = 'paket/android/ModellAblagePlugin.java.vorlage';
const sha = b => createHash('sha256').update(b).digest('hex');

export function pruefen() {
  if (!existsSync(herkunftDatei)) return [ZIEL + '/HERKUNFT.json fehlt'];
  const h = JSON.parse(readFileSync(herkunftDatei, 'utf8')), fehler = [];
  for (const name of DATEIEN) {
    const p = join(root, ZIEL, name);
    if (!existsSync(p)) { fehler.push('fehlt: ' + ZIEL + '/' + name); continue; }
    if (!h.dateien?.[name]) { fehler.push('nicht gepinnt: ' + name); continue; }
    if (sha(readFileSync(p)) !== h.dateien[name]) fehler.push('von Hand geändert: ' + ZIEL + '/' + name);
  }
  if (!h.plugin) fehler.push('Android-Plugin nicht gepinnt');
  else if (!existsSync(join(root, PLUGIN))) fehler.push('fehlt: ' + PLUGIN);
  else if (sha(readFileSync(join(root, PLUGIN))) !== h.plugin.sha256) fehler.push('von Hand geändert: ' + PLUGIN);
  return fehler;
}

const direkt = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const i = direkt ? process.argv.indexOf('--quelle') : -1;
if (i > 0) {
  const quelle = process.argv[i + 1], c = process.argv.indexOf('--commit');
  const commit = execFileSync('git', ['-C', quelle, 'rev-parse', c > 0 ? process.argv[c + 1] : 'origin/main']).toString().trim();
  const dateien = {};
  mkdirSync(join(root, ZIEL), { recursive: true });
  for (const name of DATEIEN) {
    const b = execFileSync('git', ['-C', quelle, 'show', commit + ':' + QUELLPFAD + name], { maxBuffer: 1 << 26 });
    writeFileSync(join(root, ZIEL, name), b); dateien[name] = sha(b);
  }
  const alt = existsSync(herkunftDatei) ? JSON.parse(readFileSync(herkunftDatei, 'utf8')) : {};
  writeFileSync(herkunftDatei, JSON.stringify({ ...alt, _: 'Sprachkern (Whisper, gemeinsame Ablage). Quelle: Küchen-Kern von Mein Rezeptbuch. Nie von Hand ändern, nur über tools/native/sprachkern-nachziehen.mjs.',
    quelle: 'lausiklauskn-png/Mein-Rezeptbuch', pfad: QUELLPFAD, commit, dateien }, null, 2) + '\n');
  console.log('übernommen: Sprachkern (' + DATEIEN.length + ' Dateien) aus ' + commit.slice(0, 7));
}
const v = direkt ? process.argv.indexOf('--vorlage') : -1;
if (v > 0) {
  const quelle = process.argv[v + 1];
  const commit = execFileSync('git', ['-C', quelle, 'rev-parse', 'HEAD']).toString().trim();
  const vorlage = execFileSync('git', ['-C', quelle, 'show', commit + ':' + VORLAGE]);
  const b = Buffer.from(vorlage.toString('utf8').replaceAll('{appId}', APP_ID));
  writeFileSync(join(root, PLUGIN), b);
  const h = JSON.parse(readFileSync(herkunftDatei, 'utf8'));
  h.plugin = { quelle: 'lausiklauskn-png/Mein-Mixarium', vorlage: VORLAGE, commit, vorlageSha256: sha(vorlage), ersetzt: { '{appId}': APP_ID }, datei: PLUGIN, sha256: sha(b) };
  writeFileSync(herkunftDatei, JSON.stringify(h, null, 2) + '\n');
  console.log('erzeugt: ' + PLUGIN + ' aus Vorlage ' + commit.slice(0, 7));
}
if (direkt) {
  const f = pruefen();
  if (f.length) { console.error('ROT:\n' + f.join('\n')); process.exit(1); }
  console.log('Sprachkern byte-gleich mit der Herkunft (Mein Rezeptbuch).');
}
