#!/usr/bin/env node
// Maske für fremdsprachige Vorlagen (pro-copilot-fremd.mjs): hier in Workflow PDF Pro gepflegt, andere Apps übernehmen sie byte-gleich
// (Familienakte, Private Akte, Datei-Organizer, Familienbüro, Private Brain, BookLedger). Nach jeder Änderung: --schreiben und FASSUNG im Baustein erhöhen.
//   node tools/native/fremd-pins.mjs            prüfen (Rückgabe 1 bei Abweichung)
//   node tools/native/fremd-pins.mjs --schreiben Pins neu setzen
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PFADE = ['native/pro-copilot-fremd.mjs'];
const PIN = join(root, 'native/pro-copilot-fremd-herkunft.json');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const jetzt = () => Object.fromEntries(PFADE.map((p) => [p, sha(readFileSync(join(root, p)))]));
if (process.argv.includes('--schreiben')) {
  writeFileSync(PIN, JSON.stringify({ _: 'Maske: Namen, Anschriften, Geburtsdaten und Nummern in fremdsprachigen Vorlagen finden. Quelle: Workflow PDF Pro. In Kopien nie von Hand ändern.', quelle: 'lausiklauskn-png/Workflow-PDF-Pro', fassung: +/FASSUNG = (\d+)/.exec(readFileSync(join(root, PFADE[0]), 'utf8'))[1], pfade: PFADE, dateien: jetzt() }, null, 2) + '\n');
  console.log('Pins geschrieben: ' + PFADE.length + ' Dateien');
}
const pin = existsSync(PIN) ? JSON.parse(readFileSync(PIN, 'utf8')) : null;
const fehler = !pin ? ['native/pro-copilot-fremd-herkunft.json fehlt'] : PFADE.filter((p) => pin.dateien[p] !== jetzt()[p]).map((p) => 'weicht vom Pin ab: ' + p);
if (fehler.length) { console.error('ROT:\n' + fehler.join('\n')); process.exit(1); }
console.log('Maske für fremdsprachige Vorlagen stimmt mit seinem Pin überein.');
