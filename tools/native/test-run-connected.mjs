#!/usr/bin/env node
// Probe: Stürzt der Emulator mitten in der Suite ab, muss run-connected.sh
// rasch mit dem Fehlerstatus enden. Vorher wartete „adb logcat -d“ ohne Grenze
// auf das verschwundene Gerät, und der Job hing bis zur Zeitgrenze (35 min).
// Gestellt: gradlew scheitert, adb meldet „device not found“, logcat wartet ewig.
// Gegenprobe: `--gegenprobe` nimmt die Zeitgrenze heraus und muss rot werden.
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const gegenprobe = process.argv.includes('--gegenprobe');
const tmp = mkdtempSync(join(tmpdir(), 'wfp-run-connected-'));
const GRENZE_S = 60;
try {
  mkdirSync(join(tmp, 'tools/native'), { recursive: true });
  mkdirSync(join(tmp, 'android'), { recursive: true });
  mkdirSync(join(tmp, 'bin'), { recursive: true });
  let skript = readFileSync(join(wurzel, 'tools/native/run-connected.sh'), 'utf8');
  if (!/timeout \d+ adb logcat/.test(skript)) throw new Error('run-connected.sh: adb logcat ohne Zeitgrenze');
  if (gegenprobe) skript = skript.replace(/timeout \d+ adb logcat/, 'adb logcat');
  const dateien = {
    'tools/native/run-connected.sh': skript,
    'tools/native/install-family-share-probe.sh': '#!/usr/bin/env bash\nexit 0\n',
    'android/gradlew': '#!/usr/bin/env bash\necho "Emulator weg"; exit 1\n',
    // adb wie nach dem Absturz: exec-out bricht sofort ab, logcat wartet auf das Gerät.
    'bin/adb': '#!/usr/bin/env bash\nif [ "$1" = logcat ]; then echo "- waiting for device -" >&2; exec sleep 90; fi\n'
      + 'echo "error: device \'emulator-5554\' not found" >&2; exit 1\n',
  };
  for (const [name, inhalt] of Object.entries(dateien)) {
    writeFileSync(join(tmp, name), inhalt);
    chmodSync(join(tmp, name), 0o755);
  }
  const start = Date.now();
  const r = spawnSync('bash', [join(tmp, 'tools/native/run-connected.sh')], {
    env: { ...process.env, PATH: `${join(tmp, 'bin')}:${process.env.PATH}`, RUNNER_TEMP: tmp },
    encoding: 'utf8', timeout: GRENZE_S * 1000, killSignal: 'SIGKILL',
  });
  const s = (Date.now() - start) / 1000;
  const fehler = [];
  if (r.error || r.signal) fehler.push(`hängt: nach ${GRENZE_S} s abgebrochen`);
  else if (r.status === 0) fehler.push('Fehlerstatus der Suite ging verloren (Exit 0)');
  if (!r.error && !r.signal && !/Native Laufzeitfehler/.test(r.stdout)) fehler.push('kein Hinweis mit den Laufzeitfehlern');
  if (fehler.length) {
    console.error(`✗ run-connected nach Emulator-Absturz (${s.toFixed(1)} s): ${fehler.join('; ')}`);
    process.exit(1);
  }
  console.log(`✓ run-connected nach Emulator-Absturz: Exit ${r.status} nach ${s.toFixed(1)} s (Grenze ${GRENZE_S} s)`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
