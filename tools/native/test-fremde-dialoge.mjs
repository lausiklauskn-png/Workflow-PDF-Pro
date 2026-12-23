#!/usr/bin/env node
// Probe zu fremde-dialoge.sh mit gestelltem adb: Fremde Fehlerdialoge gehen weg, der eigene bleibt stehen; ausgeblendet wird auch ohne Dialog.
// Dazu: Emulator-Start und beide Android-Reihen rufen das Skript wirklich vor den Proben auf. Gegenproben laufen am Ende mit.
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const hier = dirname(fileURLToPath(import.meta.url)), lies = n => readFileSync(join(hier, n), 'utf8'), original = lies('fremde-dialoge.sh');
const EIGEN = 'de.familyprojekt.workflowpdf.pro.debug', FREMD = 'com.google.android.apps.nexuslauncher';
const fenster = (...z) => 'WINDOW MANAGER WINDOWS\n' + z.map(x => `  Window #1 Window{4f u0 ${x}}:\n    mSession=x\n  mCurrentFocus=Window{4f u0 ${x}}\n`).join('');
function lauf(skript, dump) {
  const tmp = mkdtempSync(join(tmpdir(), 'wfp-dialoge-'));
  try {
    writeFileSync(join(tmp, 'dump'), dump); writeFileSync(join(tmp, 's.sh'), skript);
    writeFileSync(join(tmp, 'adb'), `#!/usr/bin/env bash\necho "$*" >> ${tmp}/rufe\n[ "$2" = dumpsys ] && cat ${tmp}/dump\nexit 0\n`); chmodSync(join(tmp, 'adb'), 0o755);
    const r = spawnSync('bash', [join(tmp, 's.sh')], { env: { ...process.env, ADB: '', PATH: `${tmp}:${process.env.PATH}` }, encoding: 'utf8', timeout: 20000 });
    return { rufe: existsSync(join(tmp, 'rufe')) ? readFileSync(join(tmp, 'rufe'), 'utf8').trim().split('\n') : [], code: r.status, aus: r.stdout };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
function befunde(skript) {
  const f = [], soll = (was, ok) => { if (!ok) f.push(was); }, stopp = r => r.rufe.filter(x => x.includes('force-stop')).map(x => x.split(' ').pop());
  const leer = lauf(skript, fenster(EIGEN + '/de.familyprojekt.workflowpdf.pro.MainActivity'));
  soll('Dialoge ausgeblendet', leer.rufe.some(x => x.endsWith('settings put global hide_error_dialogs 1'))); soll('ohne Dialog nichts beendet', stopp(leer).length === 0); soll('Status 0', leer.code === 0);
  const beide = lauf(skript, fenster('Application Not Responding: ' + FREMD, 'Application Not Responding: ' + EIGEN, 'Application Error: com.android.settings'));
  soll('fremde App nach ANR beendet', stopp(beide).includes(FREMD)); soll('fremde App nach Absturz beendet', stopp(beide).includes('com.android.settings'));
  soll('eigene App nie beendet', !stopp(beide).includes(EIGEN)); soll('jede nur einmal', stopp(beide).length === new Set(stopp(beide)).size); soll('eigener Dialog wird genannt', /eigenen App bleibt stehen/.test(beide.aus));
  return f;
}
const vorher = (t, a, b) => t.indexOf(a) > 0 && t.indexOf(a) < t.indexOf(b), fehler = befunde(original);
if (!vorher(lies('run-geraete.sh'), 'fremde-dialoge.sh', 'am instrument')) fehler.push('run-geraete.sh ruft es nicht vor der Probe');
if (!vorher(lies('run-connected.sh'), 'fremde-dialoge.sh', 'connectedDebugAndroidTest')) fehler.push('run-connected.sh ruft es nicht vor der Reihe');
const start = lies('emulator-starten.sh'); if (!vorher(start, 'hide_error_dialogs 1', 'ruhig=0') || !start.includes('fremde-dialoge.sh"')) fehler.push('emulator-starten.sh blendet nicht schon beim Hochfahren aus');
for (const [n, a, b] of [['eigene App beendet', 'de.familyprojekt.*) echo', 'niemand.*) echo'], ['nur ausgeblendet, offener Dialog bleibt', 'am force-stop', 'true'], ['nicht ausgeblendet', 'hide_error_dialogs 1', 'hide_error_dialogs 0'], ['Absturz übersehen', '(Not Responding|Error)', '(Not Responding)']]) {
  if (original.split(a).length !== 2) fehler.push('Anker tot: ' + n); else if (!befunde(original.replace(a, () => b)).length) fehler.push('Gegenprobe nicht gefangen: ' + n);
}
console.log(fehler.length ? 'FEHLER\n' + fehler.join('\n') : 'Fremde Fehlerdialoge: 8 Befunde richtig, 3 Aufrufstellen, 4 Gegenproben gefangen'); process.exit(fehler.length ? 1 : 0);
