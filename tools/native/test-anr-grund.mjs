#!/usr/bin/env node
// Probe: anr-grund.sh nennt die Sorte der Zeitüberschreitung richtig, auch ohne Emulator, und bleibt begrenzt. Mitschnitte gekürzt aus Lauf 52312040543.
// --gegenprobe: dieselben Prüfungen an kaputten Fassungen des Skripts, jede muss auffallen.
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const hier = dirname(fileURLToPath(import.meta.url)), gut = readFileSync(join(hier, 'anr-grund.sh'), 'utf8'), APP = 'de.familyprojekt.workflowpdf.pro.debug/de.familyprojekt.workflowpdf.pro.MainActivity';
const W = '12-28 14:21:24.223 W/WFP-Hauptfaden( 6283): ', ID = '12-28 14:21:24.464 W/InputDispatcher(  520): ';
const faden = (oben, ms = 4525) => [`${W}ANTWORTET NICHT seit ${ms} ms in scannerProbe`, ...oben.map(z => W + '  ' + z), W + '  android.os.Looper.loop(Looper.java:288)'];
const wartet = `${ID}Window 4574084 ${APP} (server) is unresponsive: 4574084 ${APP} (server) is not responding. Waited 5002ms for FocusEvent(hasFocus=false)`;
const FAELLE = {
  zeichnen: { log: [...faden(['alt.Stelle.eins(A.java:1)'], 1500), W + 'wieder da nach 1600 ms in scannerProbe', ...faden(['android.graphics.HardwareRenderer.nSyncAndDrawFrame(Native Method)']), wartet], soll: /^SORTE: Haupt-Faden der App hing und wartete auf Androids Zeichnen\n/, da: [/Waited 5002ms for FocusEvent/, /letzter Hänger\nANTWORTET NICHT seit 4525 ms[^\n]*\n {2}android\.graphics\.HardwareRenderer/, /no ANR|ANR time/], weg: [/alt\.Stelle/] },
  code: { log: [...faden(['de.familyprojekt.tresor.SafAblage.auflisten(SafAblage.java:77)']), wartet], soll: /^SORTE: Haupt-Faden der App hing, siehe Stapel\n/, da: [/SafAblage\.auflisten/] },
  fokus: { log: [`${ID}Application is not responding: ActivityRecord{1 u0 ${APP} t18} does not have a focused window`], soll: /^SORTE: Taste ohne Fenster mit Fokus/ },
  frei: { log: [wartet], soll: /^SORTE: Fenster der App nahm nichts an; der Haupt-Faden wurde dabei nicht hängend gesehen\n/, da: [/keiner über 1,5 s/] },
  fremd: { log: [`${ID}Window 1 com.google.android.apps.nexuslauncher/.NexusLauncherActivity (server) is not responding. Waited 5001ms for KeyEvent`], soll: /^SORTE: keine Zeitüberschreitung im Mitschnitt/ },
  weg: { log: [...faden(['android.graphics.HardwareRenderer.nSyncAndDrawFrame(Native Method)']), wartet], ohne: true, soll: /^SORTE: Haupt-Faden der App hing und wartete/, da: [/Emulator nicht mehr erreichbar/] },
};
function pruefen(skript) {
  const tmp = mkdtempSync(join(tmpdir(), 'wfp-anr-')), fehler = [];
  try {
    writeFileSync(join(tmp, 'anr.sh'), skript);
    for (const [name, f] of Object.entries(FAELLE)) {
      // Ohne Emulator wartet adb wie in Wirklichkeit auf das Gerät.
      writeFileSync(join(tmp, 'adb'), f.ohne ? '#!/usr/bin/env bash\necho "- waiting for device -" >&2; exec sleep 60\n' : '#!/usr/bin/env bash\n[ "$1" = get-state ] && { echo device; exit; }\ncase "$*" in *lastanr*) echo "  <no ANR has occurred since boot>";; *loadavg*) echo "11.29 9.02 4.05 1/1900 8708";; *cpuinfo*) echo "Load: 9.29 / 2.19 / 0.73";; *meminfo*) echo "MemTotal: 6069196 kB";; esac\n');
      chmodSync(join(tmp, 'adb'), 0o755); writeFileSync(join(tmp, 'log'), f.log.join('\n') + '\n');
      const start = Date.now(), r = spawnSync('bash', [join(tmp, 'anr.sh'), join(tmp, 'log'), 'Probe'], { env: { ...process.env, ADB: join(tmp, 'adb') }, encoding: 'utf8', timeout: 25000, killSignal: 'SIGKILL' }), s = (Date.now() - start) / 1000;
      if (r.error || r.signal || r.status !== 0) { fehler.push(`${name}: endet nicht mit 0 (${r.status ?? r.signal}) nach ${s.toFixed(1)} s`); continue; }
      const text = r.stdout.split('::notice')[0]; if (!f.soll.test(text)) fehler.push(`${name}: Sorte „${text.split('\n')[0]}“`);
      for (const m of f.da || []) if (!m.test(text)) fehler.push(`${name}: fehlt ${m}`); for (const m of f.weg || []) if (m.test(text)) fehler.push(`${name}: gehört nicht hinein ${m}`);
      if (!/::notice title=Warum beendet \(Probe\)::SORTE: /.test(r.stdout)) fehler.push(`${name}: kein Hinweis am Lauf`);
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return fehler;
}
if (process.argv.includes('--gegenprobe')) {
  const faelle = {
    'fremde App gilt als unsere': [` | grep -aF "$app")"`, ')"'], 'Fokus nicht unterschieden': ['does not have a focused window|no focused window', 'gibtesnicht'], 'Zeichnen nicht erkannt': ['grep -q HardwareRenderer', 'grep -q GibtEsNicht'],
    'erster statt letzter Stapel': [`awk '/^ANTWORTET NICHT/{s=$0;an=1;next}`, `awk '/^ANTWORTET NICHT/{if(!s)an=1;s=s?s:$0;next}`], 'wartet ohne Grenze auf den Emulator': ['timeout 8 "$adb" get-state', '"$adb" get-state'],
    'kein Hinweis am Lauf': ["print('::notice", "0 and print('::notice"], 'freier Haupt-Faden gilt als hängend': ['elif [ -n "$stapel" ]', 'elif true'] };
  let durch = pruefen(gut).length; if (durch) console.log('KONTROLLE ROT');
  for (const [n, [a, b]] of Object.entries(faelle)) { if (gut.split(a).length !== 2) { durch++; console.log('TOT  ' + n); continue; } const f = pruefen(gut.replace(a, () => b)); if (!f.length) durch++; console.log((f.length ? 'gefangen: ' : 'DURCHGERUTSCHT: ') + n + (f.length ? ' – ' + f[0].slice(0, 110) : '')); }
  process.exit(durch ? 1 : 0);
}
const f = pruefen(gut); f.forEach(x => console.log('ROT  ' + x)); console.log(`${Object.keys(FAELLE).length} Mitschnitte geprüft, ${f.length} Fehler`); process.exit(f.length ? 1 : 0);
