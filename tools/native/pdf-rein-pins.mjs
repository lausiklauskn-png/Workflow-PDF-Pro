#!/usr/bin/env node
// PDF-Aufräumer der Apps (pro-pdf-rein.js): hier in Workflow PDF Pro gepflegt, andere Apps übernehmen ihn byte-gleich
// (Familienbüro, Familienakte, Private Akte …). Nach jeder Änderung: --schreiben und FASSUNG im Baustein erhöhen.
//   node tools/native/pdf-rein-pins.mjs            prüfen (Rückgabe 1 bei Abweichung)
//   node tools/native/pdf-rein-pins.mjs --schreiben Pins neu setzen
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PFADE = ['native/pro-pdf-rein.js'];
const PIN = join(root, 'native/pro-pdf-rein-herkunft.json');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const jetzt = () => Object.fromEntries(PFADE.map((p) => [p, sha(readFileSync(join(root, p)))]));
if (process.argv.includes('--schreiben')) {
  writeFileSync(PIN, JSON.stringify({ _: 'PDFs ohne Reste schreiben: gelöschte Seiten stecken nicht mehr in der Datei. Quelle: Workflow PDF Pro. In Kopien nie von Hand ändern.', quelle: 'lausiklauskn-png/Workflow-PDF-Pro', fassung: +/FASSUNG = (\d+)/.exec(readFileSync(join(root, PFADE[0]), 'utf8'))[1], pfade: PFADE, dateien: jetzt() }, null, 2) + '\n');
  console.log('Pins geschrieben: ' + PFADE.length + ' Dateien');
}
const pin = existsSync(PIN) ? JSON.parse(readFileSync(PIN, 'utf8')) : null;
const fehler = !pin ? ['native/pro-pdf-rein-herkunft.json fehlt'] : PFADE.filter((p) => pin.dateien[p] !== jetzt()[p]).map((p) => 'weicht vom Pin ab: ' + p);
if (fehler.length) { console.error('ROT:\n' + fehler.join('\n')); process.exit(1); }
console.log('PDF-Aufräumer stimmt mit seinem Pin überein.');
