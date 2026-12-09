#!/usr/bin/env node
// Gegenprobe „Stapel prüfen“: je Fall wird in einer Wegwerf-Kopie ein Fehler eingebaut; tools/native/test-stapel.mjs muss dann
// rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Titels>.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const M = 'native/native-stapel.mjs', T = 'native/native-tresorordner.js';
const faelle = [
  ['Kontrolle (ohne Fehler)', M, "const FASSUNG = 1;", "const FASSUNG = 1;"],
  ['fremder QR-Code zählt als Trennblatt', M, 'trennblatt: qr.gefunden,', 'trennblatt: qr.treffer > 0.3,'],
  ['Trennblatt wird nie erkannt', M, 'trennblatt: qr.gefunden,', 'trennblatt: false,'],
  ['kein Vorschlag ohne Trennblatt', M, "schnitte: Object.fromEntries([...v.schnitte.entries()]", "schnitte: Object.fromEntries([...v.schnitte.entries()].filter(([, art]) => art === 'sicher')"],
  ['Tipp in den Spalt wirkt nicht', M, "if (a.wahl.schnitte[i]) delete a.wahl.schnitte[i]; else a.wahl.schnitte[i] = 'hand';", 'void i;'],
  ['Ablegen ohne Bestätigung möglich', M, "if (!briefe.every(b => b.bestaetigt)) throw new Error(L('Nicht alle Briefe bestätigt', 'Not all letters confirmed'));", ''],
  ['Ablegen-Knopf nicht gesperrt', M, "data-ablegen${ok === n ? '' : ' disabled'}", 'data-ablegen'],
  ['Korrektur nicht im Text', M, 'seiten[i].zeilen[zi] = wortKorrigieren(z, s, l, neu);', 'seiten[i].zeilen[zi] = wortKorrigieren(z, s, l, null);'],
  ['× ändert das Wort', M, "f.querySelector('[data-wort-weg]').onclick = () => f.remove();", "f.querySelector('[data-wort-weg]').onclick = () => void setzen(null);"],
  ['lesbare Kopie falsch benannt', M, 'const name = nameSaeubern(opt.namen && opt.namen[k] ||', "const name = nameSaeubern('Kopie ' + k ||"],
  ['lesbare Kopie ohne Textschicht', M, 'scan: a.angelegt.slice(0, 24) }, z, libKopie())', 'scan: a.angelegt.slice(0, 24) }, [], libKopie())'],
  ['lesbare Kopie auch wenn aus', M, '  if (opt.kopie) {', '  if (true) {'],
  ['gleicher Name überschreibt', M, 'const n = eindeutigerName(f.name, belegt);', 'const n = f.name;'],
  ['Fortsetzen liest alles neu', M, 'const bytes = await S1.datei(a.id), vorher = await S1.seiten(a.id);', 'const bytes = await S1.datei(a.id), vorher = [];'],
  ['Abbrechen hält nicht an', M, 'vorher, abbrechen: () => LAUF.stopp,', 'vorher, abbrechen: () => false,'],
  ['Fortschritt ohne Dateizahl', M, "Datei ${a.nr || 1} von ${a.dateien || 1}`, `Page", "Datei 1 von 1`, `Page"],
  ['kein Hintergrunddienst', M, "await ProHintergrund.beginnen({ art: 'stapel'", "await null && ProHintergrund.beginnen({ art: 'stapel'"],
  ['Eingang startet nichts', T, "document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen',{detail:{ids}}));", ''],
  ['Scanner startet nichts', M, '  knopf(); scannerAnbinden();', '  knopf();'],
  ['Einzelbrief wird gemeldet', M, "if (a.automatisch && teile.length < 2 && !Object.keys(a.wahl.weg).length)", 'if (false)'],
  ['Original wird verändert', M, "d.folderId = o.id; d.stapelAufgeteilt =", "await DB().putFile(d.id, new Uint8Array(pdfs[0])); d.folderId = o.id; d.stapelAufgeteilt ="],
  ['Zurückholen entfernt nichts', M, "for (const d of a.teileIds) { await DB().del('docs', d); await DB().del('files', d); }", ''],
  ['Herkunft: ein Byte im Kern geändert', 'native/stapel-kern/erkennung.mjs', 'export const TRENNBLATT_SCHWELLE = 0.85;', 'export const TRENNBLATT_SCHWELLE = 0.86;'],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'stapel-gp-'));
  try {
    for (const teil of ['android/app/src', 'android/app/build.gradle', 'windows/src-tauri/tauri.conf.json', 'native', 'tools', 'upstream', 'docs', 'windows/bridge', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false, grund = '';
    try {
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', join(tmp, 'tools/native/test-stapel.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 900000, stdio: 'pipe' });
    } catch (e) { rot = true; grund = String(e.stdout || e.stderr || e.message).match(/not ok \d+ - [^\n]*/g)?.slice(-2).join(' | ') || 'Bau rot'; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}${rot ? ' – ' + grund : ''}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${rot ? ' – ' + grund : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
