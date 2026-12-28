// Prüfabläufe und Merge-Reste (HS-WPP, 22.12.2026): Übrig gebliebene Merge-Zeichen in native-foundation.yml machten die Datei ungültig – GitHub
// startete keinen einzigen Job und meldete nur „failure“. Geprüft: keine Merge-Zeichen am Zeilenanfang in versionierten Textdateien; jeder Ablauf
// ist gültiges YAML ohne doppelte Schlüssel, hat mindestens einen Job mit Schritten und ruft nur npm-Skripte auf, die es gibt.
// --gegenprobe: dieselbe Prüfung an kaputten Fassungen, jede muss auffallen.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const ORT = '.github/workflows', skripte = Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).scripts);
const LESER = `
import json, sys, yaml
class L(yaml.SafeLoader): pass
def m(l, n, deep=False):
    k = [l.construct_object(a, deep=True) for a, _ in n.value]
    d = {str(x) for x in k if k.count(x) > 1}
    if d: raise yaml.YAMLError('doppelter Schluessel: ' + ', '.join(sorted(d)))
    return yaml.SafeLoader.construct_mapping(l, n, deep=True)
L.add_constructor('tag:yaml.org,2002:map', m)
try: d = yaml.load(sys.stdin.read(), L); print(json.dumps({'jobs': {str(k): {'schritte': len((v or {}).get('steps') or []), 'uses': bool((v or {}).get('uses')), 'texte': [str((s or {}).get('run') or '') + ' ' + str(((s or {}).get('with') or {}).get('script') or '') for s in ((v or {}).get('steps') or [])]} for k, v in ((d or {}).get('jobs') or {}).items()}}))
except yaml.YAMLError as e: print(json.dumps({'fehler': ' '.join(str(e).split())[:200]}))
`;
const mergeReste = t => t.split('\n').flatMap((z, i) => /^(<{7}|>{7}|\|{7})( |\r?$)/.test(z) ? [i + 1] : []);
function ablaufPruefen(name, text) {
  const aus = mergeReste(text).map(z => `${name}:${z} Merge-Zeichen`), r = spawnSync('python3', ['-c', LESER], { input: text, encoding: 'utf8' });
  if (r.status) throw new Error('YAML ließ sich nicht prüfen, python3 mit PyYAML fehlt: ' + (r.stderr || r.error || '').toString().trim().split('\n').pop());
  const d = JSON.parse(r.stdout); if (d.fehler) return [...aus, `${name}: kein gültiges YAML – ${d.fehler}`];
  const jobs = Object.entries(d.jobs); if (!jobs.length) aus.push(`${name}: kein Job`); for (const [k, j] of jobs) if (!j.schritte && !j.uses) aus.push(`${name}: Job ${k} ohne Schritte`);
  // Android-Reihe: die Probe-Fassung muss gebaut sein, BEVOR der Emulator startet – baut Gradle nebenher, hängt die App über 5 s und Android bricht die Reihe ab.
  for (const [k, j] of jobs) { const reihe = (j.texte || []).findIndex(t => /run-(connected|product-suite)\.sh/.test(t)); if (reihe >= 0 && !j.texte.slice(0, reihe).some(t => /assembleDebug\b/.test(t) && /assembleDebugAndroidTest\b/.test(t))) aus.push(`${name}: Job ${k} baut die Probe-Fassung erst neben dem laufenden Emulator`); }
  for (const m of text.matchAll(/npm run ([\w:.-]+)/g)) if (!skripte.includes(m[1])) aus.push(`${name}: npm-Skript „${m[1]}“ gibt es nicht`);
  return aus;
}
if (process.argv.includes('--gegenprobe')) {
  const gut = readFileSync(join(root, ORT, 'native-foundation.yml'), 'utf8'), faelle = {
    'Merge-Zeichen': gut.replace(/\njobs:\n/, '\n<<<<<<< HEAD\njobs:\n=======\n>>>>>>> zweig\n'), 'Einrückung kaputt': gut.replace(/\n    runs-on:/, '\n  runs-on'), 'doppelter Job': gut + '\n  copilot:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: echo\n',
    'keine Jobs': gut.replace(/\njobs:\n[\s\S]*/, '\njobs:\n'), 'Bau neben dem Emulator': gut.replace(' :app:assembleDebugAndroidTest', ''), 'Bau nach der Reihe': (s => gut.replace(s, '') + s)(gut.match(/      - name: Probe-Fassung bauen[\s\S]*?assembleDebugAndroidTest\n/)?.[0] || ''),
    'Skript fehlt': gut.replace(/npm run test:pdf-rein/, 'npm run test:gibt-es-nicht') };
  let durch = ablaufPruefen('unverändert', gut).length; if (durch) console.log('KONTROLLE ROT');
  for (const [n, t] of Object.entries(faelle)) { if (t === gut) { durch++; console.log('TOT  ' + n); continue; } const f = ablaufPruefen(n, t); if (!f.length) durch++; console.log(f.length ? 'gefangen: ' + f[0].slice(0, 140) : 'DURCHGERUTSCHT: ' + n); }
  process.exit(durch ? 1 : 0);
}
const fehler = [], g = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }), dateien = g.status ? [] : g.stdout.split('\0').filter(Boolean);
if (process.env.CI && !dateien.length) fehler.push('git ls-files liefert nichts');
for (const d of dateien) { let b; try { b = readFileSync(join(root, d)); } catch { continue; } if (b.subarray(0, 8000).includes(0) || d.startsWith(ORT + '/')) continue; for (const z of mergeReste(b.toString('utf8'))) fehler.push(`${d}:${z} Merge-Zeichen`); }
const ablaeufe = readdirSync(join(root, ORT)).filter(n => /\.ya?ml$/.test(n)); for (const n of ablaeufe) fehler.push(...ablaufPruefen(n, readFileSync(join(root, ORT, n), 'utf8')));
fehler.forEach(f => console.log('ROT  ' + f)); console.log(`${dateien.length} Dateien, ${ablaeufe.length} Abläufe geprüft, ${fehler.length} Fehler`); process.exit(fehler.length ? 1 : 0);
