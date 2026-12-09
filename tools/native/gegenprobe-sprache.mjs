#!/usr/bin/env node
// Gegenprobe Spracherkennung (Wahl „Android“, Klaus 09.12.2026): je Fall wird die Korrektur in einer Wegwerf-Kopie zurückgenommen;
// tools/native/test-sprache.mjs muss dann rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Titels>.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const faelle = [
  ['Kontrolle (ohne Fehler)', 'native/native-sprache.mjs', 'const W = window;', 'const W = window;'],
  ['Mikrofon gibt die Art nicht weiter', 'native/native-speech.js', ",art:window.WFPSprachArt?.()||'google'", ''],
  ['Wahl „Android“ wirkt nicht', 'native/native-sprache.mjs', "W.WFPSprachArt = () => (!zwingeGoogle && androidDa && E().weg === 'android' ? 'android' : 'google');", "W.WFPSprachArt = () => 'google';"],
  ['„Android“ auch ohne Android-App wählbar', 'native/native-sprache.mjs', `data-weg="android" \${androidDa ? '' : 'disabled'}`, 'data-weg="android"'],
  ['Wahl „Android“ wird vergessen', 'native/native-sprache.mjs', "  if (e.weg !== 'geraet' && e.weg !== 'android') e.weg = 'google';", "  if (e.weg !== 'geraet') e.weg = 'google';"],
  ['„Android“ fehlt in der Erklärung', 'native/native-sprache.mjs', 'Android: die Spracherkennung des Systems, wo möglich auf dem Gerät ohne Netz (sonst wie das Gerät es anbietet); nur in der Android-App. ', ''],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'sprache-gp-'));
  try {
    for (const teil of ['android/app/src', 'android/app/build.gradle', 'windows/src-tauri/tauri.conf.json', 'native', 'tools', 'upstream', 'docs', 'windows/bridge', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false;
    try {
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', join(tmp, 'tools/native/test-sprache.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000, stdio: 'pipe' });
    } catch { rot = true; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
