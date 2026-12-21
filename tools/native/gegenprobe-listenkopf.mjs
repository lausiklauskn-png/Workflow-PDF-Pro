#!/usr/bin/env node
// Gegenprobe kompakter Listenkopf (Klaus 09.12.2026): je Fall wird die Änderung in einer Wegwerf-Kopie zurückgenommen;
// tools/native/test-listenkopf.mjs muss dann rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Titels>.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const J = 'native/native-ueberall.js', C = 'native/native.css', B = 'native/native-bibliothek.js';
const faelle = [
  ['Kontrolle (ohne Fehler)', J, "'use strict';", "'use strict';"],
  ['Kasten wieder groß', J, "    k.element.classList.add('wpp-ue-schlank');\n", ''],
  ['Tresor-Treffer nicht unter den Karten', B, "if (ue && g && g.nextElementSibling !== ue) g.after(ue);", ''],
  ['eigene Bibliothek doppelt (Liste + Karten)', B, "if (app && app.checked) { app.checked = false; app.dispatchEvent(new Event('change')); }", ''],
  ['Enter sucht nicht über die Haken', J, '      if (weitere && (document.getElementById(\'bibSuche\')?.value || \'\').trim()) void k.suchen();', '      if (false) void k.suchen();'],
  ['Bedeutung bleibt in der Bildzeile', B, "if (bed && angebot && bed.previousElementSibling !== angebot) angebot.after(bed);", ''],
  ['Pillen wieder dick', C, 'padding:2px 14px;line-height:1.4;min-height:44px', 'padding:7px 14px;line-height:1.4;min-height:44px'],
  ['Tippfläche unter 44 px', C, 'border:7px solid transparent;border-left-width:0;border-right-width:0;background-clip:padding-box;box-shadow:inset 0 0 0 2px var(--linie);padding:2px 14px;line-height:1.4;min-height:44px', 'box-shadow:inset 0 0 0 2px var(--linie);padding:2px 14px;line-height:1.4'],
  ['gewählte Pille mit Farbrand', C, 'body .ordner-chip.on{border-color:transparent;', 'body .ordner-chip.on{'],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'listenkopf-gp-'));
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
      execFileSync('node', ['--test', join(tmp, 'tools/native/test-listenkopf.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000, stdio: 'pipe' });
    } catch { rot = true; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
