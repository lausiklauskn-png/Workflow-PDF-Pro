// Gegenprobe zu test-abrufe.mjs: jede Sabotage muss die Probe ROT machen, das unveränderte Bündel bleibt grün. Je Fall eine Kopie des Bündels (Verweise auf www/,
// nur die geänderte Datei echt). NUR_FALL=<Teil des Namens>. Zwei Fälle laufen nebeneinander.
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www');
// heimlich: ein Abruf (leitung: eine Verbindung) beim Tipp auf diese Knöpfe
const neuVon = f => (f.heimlich ? `<script>document.addEventListener('click',e=>{if(e.target.closest(${JSON.stringify(f.heimlich)}))${f.leitung ? "try{new WebSocket('wss://relay.family-projekt.de/heimlich');}catch(_){}" : "fetch('https://family-projekt.de/heimlich').catch(()=>{});"}},true);</script></body>` : f.neu);
const FAELLE = [
  { name: 'Kontrolle: Mycel, Siegel, Modell liegt da', teil: 'BCD', gruen: true },
  { name: 'Abruf im Dokumentkopf', teil: 'A', nur: 'Dok', datei: 'index.html', alt: '</body>', heimlich: '#wppDokKopf button', soll: 'ungefragter Abruf' },
  { name: 'Abruf in einem Fenster der Bibliothek', teil: 'A', nur: 'Bib', datei: 'index.html', alt: '</body>', heimlich: '#modals .dlg button', soll: 'ungefragter Abruf' },
  { name: 'Verbindung beim Klappen in den Einstellungen', teil: 'A', nur: 'Ein', datei: 'index.html', alt: '</body>', heimlich: '[data-wpp-es="netz"]', leitung: true, soll: 'ungefragte Verbindung' },
  { name: 'Abruf im Copilot', teil: 'A', nur: 'Cop', datei: 'index.html', alt: '</body>', heimlich: '#cp button', soll: 'ungefragter Abruf' },
  { name: 'Abruf im Mycel-Fenster', teil: 'B', datei: 'index.html', alt: '</body>', heimlich: '#sbkim-rdv-panel button', soll: 'heimlich' },
  // Seit Kern 1.2.25 sehen Mycel-Fenster und Siegel über ladeVomGeraet() still nach; die Sperre sitzt damit in Modul 03 und nicht mehr allein in app.js
  { name: 'Mycel und Siegel dürfen wieder ungefragt laden', teil: 'CD', datei: 'vendor/sbkim/03_embedding.js', alt: '    deviceRun = true;\n', neu: '    deviceRun = false; onlyDevice = false;\n', soll: 'Antwort holen' },
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-abruf-')), teile = (f.datei || '').split('/'); let von = WWW, nach = ziel;
  for (let i = 0; i < Math.max(1, teile.length); i++) { for (const e of await readdir(von)) if (e !== teile[i]) await symlink(join(von, e), join(nach, e)); if (i < teile.length - 1) { von = join(von, teile[i]); nach = join(nach, teile[i]); await mkdir(nach); } }
  if (f.datei) { const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('toter Anker: ' + f.name); await mkdir(dirname(join(ziel, f.datei)), { recursive: true }); await writeFile(join(ziel, f.datei), s.replace(f.alt, () => neuVon(f))); }
  return ziel;
}
const nurFall = process.env.NUR_FALL || '', offen = FAELLE.filter(f => f.name.includes(nurFall)); let gefangen = 0, durch = 0;
async function einer(f) {
  const www = await kopie(f), k = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-abrufe.mjs')], { env: { ...process.env, WWW: www, TEIL: f.teil, NUR: f.nur || '' }, timeout: 420000 }); let aus = '';
  k.stdout.on('data', d => { aus += d; }); k.stderr.on('data', d => { aus += d; }); const code = await new Promise(ja => k.on('close', ja)); await rm(www, { recursive: true, force: true });
  if (f.gruen) { if (code === 0) console.log('GRÜN  ' + f.name); else { durch++; console.log('ROT   ' + f.name + ' — ' + aus.split('error:')[1]?.slice(0, 300)); } return; }
  if (code && aus.includes(f.soll)) { gefangen++; console.log('gefangen ' + f.name); } else { durch++; console.log((code ? 'FALSCHER GRUND ' : 'DURCHGERUTSCHT ') + f.name + ' — ' + aus.split('error:')[1]?.slice(0, 300)); }
}
await Promise.all([0, 1].map(async () => { while (offen.length) await einer(offen.shift()); }));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`); process.exit(durch ? 1 : 0);
