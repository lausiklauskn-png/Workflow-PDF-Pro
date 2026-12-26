#!/usr/bin/env node
// Schon verteilte Apps (Tresor-Paket 1.0.36) müssen lesen können, was die neue Fassung schreibt, auch nach einem harten Abbruch an jeder Stelle.
// Braucht nur javac/java. Mit --gegenprobe wird der neue Stand wieder direkt unter seinem Namen geschrieben und muss rot werden.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const hier = dirname(fileURLToPath(import.meta.url)), neu = join(hier, '../../android/app/src/main/java/de/familyprojekt/tresor'), gegen = process.argv.includes('--gegenprobe');
const GEGEN = { 'direkt geschriebener Stand': ['String zwischen = ordner + "/neu-" + neu.substring(2);', 'String zwischen = ordner + "/v-" + nr + UUID.randomUUID() + ".fpt";'], 'direkt geschriebener Fach-Schlüssel': ['String zwischen = ordner + "neu-" + UUID.randomUUID() + "-" + name;', 'if (!ablage.gibtEs(pfad)) neuSchreiben(pfad, daten);\n        if (daten != null) return;\n        String zwischen = "";'], 'leere Schlüsseldatei weggeräumt': ['boolean da = ablage.gibtEs(fachPfad(f));', 'boolean da = ablage.gibtEs(fachPfad(f));\n        if (da && ablage.lesen(fachPfad(f), KLEIN).length == 0) { ablage.loeschen(fachPfad(f)); da = false; }'] };
if (gegen && !process.env.TRESOR_ALT_FALL) { let durch = 0; for (const f of Object.keys(GEGEN)) durch += spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--gegenprobe'], { stdio: 'inherit', env: { ...process.env, TRESOR_ALT_FALL: f } }).status ? 1 : 0; process.exit(durch ? 1 : 0); }
const fall = process.env.TRESOR_ALT_FALL;
const tmp = mkdtempSync(join(tmpdir(), 'tresor-alt-')); let rot = 0;
try {
  const alt = join(tmp, 'alt'), kl = join(tmp, 'neu'), src = join(tmp, 'src'); for (const d of [alt, kl, src]) mkdirSync(d);
  const javac = (ziel, dateien, cp = '') => execFileSync('javac', ['-encoding', 'UTF-8', '-nowarn', '-d', ziel, ...(cp ? ['-cp', cp] : []), ...dateien], { stdio: ['ignore', 'ignore', 'pipe'] });
  javac(alt, readdirSync(join(hier, 'leser-1.0.36')).filter(n => n.endsWith('.java')).map(n => join(hier, 'leser-1.0.36', n)));
  for (const n of readdirSync(neu)) if (n.endsWith('.java') && n !== 'SafAblage.java') {
    let t = readFileSync(join(neu, n), 'utf8');
    if (gegen && n === 'TresorOrdner.java') { const [a, b] = GEGEN[fall]; if (t.split(a).length !== 2) throw Error('Anker fehlt'); t = t.replace(a, () => b); }
    writeFileSync(join(src, n), t);
  }
  javac(kl, [...readdirSync(src).map(n => join(src, n)), join(hier, 'AlteLeserProbe.java')]);
  for (const art of [[], ['ohneUmbenennen']]) { const r = spawnSync('java', ['-cp', kl, 'AlteLeserProbe', alt + '/', ...art], { encoding: 'utf8' }); console.log(r.stdout.trim()); if (r.status !== 0) { rot++; if (!r.stdout.includes('Fehler')) console.log(r.stderr.slice(-2000)); } if (gegen) break; }
} finally { rmSync(tmp, { recursive: true, force: true }); }
if (gegen) { console.log((rot ? 'gefangen: ' : 'DURCHGERUTSCHT: ') + fall); process.exit(rot ? 0 : 1); }
process.exit(rot ? 1 : 0);
