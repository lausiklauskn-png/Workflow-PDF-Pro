// Gegenprobe zu test-seiten-frei.mjs: jede Sabotage muss die Probe ROT machen, das unveränderte Bündel bleibt grün. Je Fall eine Kopie des Bündels (Verweise auf www/,
// nur die geänderte Datei echt). NUR_FALL=<Teil des Namens>. Zwei Fälle laufen nebeneinander.
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www');
const FAELLE = [
  { name: 'Kontrolle: Markieren, Filter, Rollen und Wechseln', teil: 'AB', gruen: true },
  { name: 'Ein alter Zeichenlauf hält das neue Dokument auf', teil: 'J', datei: 'assets/app.js', alt: 'if (!BLATT.lauf || BLATT.lauf.pdf !== S.pdf) {', neu: 'if (!window.__einLauf) { window.__einLauf = true;', soll: 'danach' },
  { name: 'Vorschau gilt als fertige Seite', teil: 'A', datei: 'assets/app.js', alt: 'const z = BLATT.von.get(el); return !!z && !z.veraltet', neu: 'const z = BLATT.von.get(el); if (z && z.mini) return true; return !!z && !z.veraltet', soll: 'Timeout' },
  { name: 'Seiten werden nie freigegeben', teil: 'A', datei: 'assets/app.js', alt: 'const z = BLATT.von.get(el), c = z && z.c; if (!c ||', neu: 'const z = BLATT.von.get(el), c = z && z.c; if (!ohneVorschau || !c ||', soll: 'Timeout' },
  { name: 'Ausgeblendete Farbe wird beim Neuzeichnen wieder gezeichnet', teil: 'B', datei: 'native/pro-markieren.js', alt: 'try { if (filterAn() && p && p.canvasContext', neu: 'try { if (false && p && p.canvasContext', soll: 'ausgeblendet' },
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-frei-')), teile = (f.datei || '').split('/'); let von = WWW, nach = ziel;
  for (let i = 0; i < Math.max(1, teile.length); i++) { for (const e of await readdir(von)) if (e !== teile[i]) await symlink(join(von, e), join(nach, e)); if (i < teile.length - 1) { von = join(von, teile[i]); nach = join(nach, teile[i]); await mkdir(nach); } }
  if (f.datei) { const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('toter Anker: ' + f.name); await mkdir(dirname(join(ziel, f.datei)), { recursive: true }); await writeFile(join(ziel, f.datei), s.replace(f.alt, () => f.neu)); }
  return ziel;
}
const nurFall = process.env.NUR_FALL || '', offen = FAELLE.filter(f => f.name.includes(nurFall)); let gefangen = 0, durch = 0;
async function einer(f) {
  const www = await kopie(f), k = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-seiten-frei.mjs')], { env: { ...process.env, WWW: www, TEIL: f.teil }, timeout: 420000 }); let aus = '';
  k.stdout.on('data', d => { aus += d; }); k.stderr.on('data', d => { aus += d; }); const code = await new Promise(ja => k.on('close', ja)); await rm(www, { recursive: true, force: true });
  if (f.gruen) { if (code === 0) console.log('GRÜN  ' + f.name); else { durch++; console.log('ROT   ' + f.name + ' — ' + aus.split('error:')[1]?.slice(0, 300)); } return; }
  if (code && aus.includes(f.soll)) { gefangen++; console.log('gefangen ' + f.name); } else { durch++; console.log((code ? 'FALSCHER GRUND ' : 'DURCHGERUTSCHT ') + f.name + ' — ' + aus.split('error:')[1]?.slice(0, 300)); }
}
await Promise.all([0, 1].map(async () => { while (offen.length) await einer(offen.shift()); }));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`); process.exit(durch ? 1 : 0);
