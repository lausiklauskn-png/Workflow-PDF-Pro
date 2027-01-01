#!/usr/bin/env node
// Video-Handbuch der Apps (native/pro-video-handbuch.*): hier gepflegt, byte-gleich in die anderen Apps (docs/BAUSTEIN-VIDEO-HANDBUCH.md). Nach jeder Änderung: --schreiben.
//   node tools/native/video-pins.mjs             prüfen (Rückgabe 1 bei Abweichung)
//   node tools/native/video-pins.mjs --schreiben Pins neu setzen
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PFADE = ['native/pro-video-handbuch.js', 'native/pro-video-handbuch.css', 'tools/native/test-video-handbuch.mjs'], PIN = join(root, 'native/pro-video-handbuch-herkunft.json');
const sha = b => createHash('sha256').update(b).digest('hex'), jetzt = () => Object.fromEntries(PFADE.map(p => [p, sha(readFileSync(join(root, p)))]));
if (process.argv.includes('--schreiben')) {
  const fassung = Number(readFileSync(join(root, PFADE[0]), 'utf8').match(/FASSUNG = (\d+)/)[1]);
  writeFileSync(PIN, JSON.stringify({ _: 'Video-Handbuch der Apps (Kamera-Zeichen, Kapitelliste, kleines Fenster). Quelle: Workflow PDF Pro. In Kopien nie von Hand ändern.', quelle: 'lausiklauskn-png/Workflow-PDF-Pro', fassung, pfade: PFADE, dateien: jetzt() }, null, 2) + '\n'); console.log('Pins geschrieben: ' + PFADE.length + ' Dateien');
}
const pin = existsSync(PIN) ? JSON.parse(readFileSync(PIN, 'utf8')) : null, ist = jetzt();
const fehler = !pin ? ['native/pro-video-handbuch-herkunft.json fehlt'] : PFADE.filter(p => pin.dateien[p] !== ist[p]).map(p => 'weicht vom Pin ab: ' + p);
if (fehler.length) { console.error('ROT:\n' + fehler.join('\n')); process.exit(1); }
console.log('Baustein Video-Handbuch stimmt mit seinem Pin überein.');
