#!/usr/bin/env node
// Gegenprobe „Seite putzen“: je Fall wird der Lesekern oder sein Anschluss in einer Wegwerf-Kopie sabotiert;
// tools/native/test-lesekern.mjs muss dann rot werden. Sabotagen am Lesekern werden in der Kopie neu gepinnt
// (sonst wäre die Probe nur am Pin rot, nicht am Verhalten) – außer im Fall „Pin“. Braucht WFP_CHROMIUM wie die Probe.
// NUR_FALL=<Teil des Titels>.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const K = 'native/lesekern/seite-putzen.js';
const faelle = [
  ['Kontrolle (ohne Fehler)', K, "'use strict';", "'use strict';"],
  ['Putzen wirkt nicht (Seite geht ungeputzt durch)', K, 'try { r = putzen(quelle, opt); }', 'try { r = { leinwand: quelle, winkel: 0, gedreht: false, ms: 0 }; }'],
  ['Schräglage wird nicht geradegezogen', K, 'if (gerade) { winkel = winkelSchaetzen(gr);', 'if (false) { winkel = winkelSchaetzen(gr);'],
  ['Farbmuster bleibt (Grau statt hellster Kanal)', K, "getImageData(0, 0, c.width, c.height), farbe);", "getImageData(0, 0, c.width, c.height), false);"],
  ['Papier wird nicht ausgeglichen', K, 'if (papier) gr = hintergrund(gr);', ''],
  ['Kästen nicht auf das Original zurückgerechnet', K, 'if (r.gedreht && erg && erg.data) zurueckrechnen(erg.data, r.winkel, quelle.width, quelle.height);', ''],
  ['Seitenaufteilung bleibt PSM 6', K, "psm: '3'             // Seitenaufteilung", "psm: '6'             // Seitenaufteilung"],
  ['Aus-Schalter wirkungslos', K, 'if (opt.an && !opt.an()) return', 'if (false) return'],
  ['Eigene PSM des Aufrufers überschrieben', K, "if (p && Object.prototype.hasOwnProperty.call(p, 'tessedit_pageseg_mode')) eigenePsm = true;", ''],
  ['Gespeichertes Bild wird verändert', K, "var neu = leinwandVon(opt), c = quelle;", "var neu = leinwandVon(opt), c = quelle; quelle.getContext('2d').fillRect(0, 0, 3, 3);"],
  ['Prüfkern wird mitgeputzt', 'native/native-lesekern.js', 'var j = vomPruefkern();', 'var j = false;'],
  ['Anschluss fehlt in der Seite', 'tools/native/prepare-web.mjs', "['pro-bedienung.js','pro-hintergrund.js','pro-geraet.js',...lesekernFiles,", "['pro-bedienung.js','pro-hintergrund.js','pro-geraet.js',"],
  ['Pin: Lesekern in der Kopie geändert, nicht neu gepinnt', K, 'kachel: 16,', 'kachel: 24,'],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'lesekern-gp-'));
  try {
    for (const teil of ['native', 'tools/native', 'upstream', 'docs', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false, grund = '';
    try {
      if (datei === K && !titel.startsWith('Pin')) execFileSync('node', [join(tmp, 'tools/native/lesekern-pins.mjs'), '--schreiben'], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', join(tmp, 'tools/native/test-lesekern.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000, stdio: 'pipe' });
    } catch (e) { rot = true; grund = (String(e.stdout || '') + String(e.stderr || '')).split('\n').find(z => /error:|Error:/.test(z))?.trim().slice(0, 140) || ''; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}${rot ? '  ' + grund : ''}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${rot ? '  ← ' + grund : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
