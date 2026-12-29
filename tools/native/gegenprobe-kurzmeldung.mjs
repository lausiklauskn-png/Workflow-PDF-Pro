// Gegenprobe zu tools/native/test-kurzmeldung.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben. NUR_FALL="…" wählt aus.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), JS = 'native/native-bibliothek.js', CSS = 'native/native-bibliothek.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABC', gruen: true },
  { name: 'Meldung liegt auf dem untersten Knopf der Leiste', teil: 'A', datei: JS, alt: "['wppWzLeiste', 'wppUnter'].map(id => kasten($(id)))", neu: '[]' },
  { name: 'Meldung weicht zur falschen Seite aus', teil: 'A', datei: CSS, alt: '(var(--wpp-toast-links, 0px) - var(--wpp-toast-rechts, 0px)) / 2', neu: '(var(--wpp-toast-rechts, 0px) - var(--wpp-toast-links, 0px)) / 2' },
  { name: 'Meldung bleibt so breit wie ohne Leiste', teil: 'A', datei: CSS, alt: 'calc(100vw - 1rem - var(--wpp-toast-links, 0px) - var(--wpp-toast-rechts, 0px))', neu: 'calc(100vw - 1rem)' },
  { name: 'Fenster: Meldung liegt über ✕ und ⓘ (wie 1.0.40)', teil: 'B', datei: JS, alt: "Math.round(k.bottom + 4) + 'px'", neu: "''" },
  { name: 'Fenster: Meldung ohne feste Höhe unten verankert', teil: 'B', datei: CSS, alt: '.toast:has(~ #modals > .dlg-grund) { bottom: auto !important; }', neu: '.toast:has(~ #modals > .dlg-grund) { bottom: .5rem !important; }' },
  { name: 'Stapel prüfen: Meldung liegt darunter (wie 1.0.40)', teil: 'C', datei: CSS, alt: '.toast { z-index: 2100; }', neu: '.toast { }' },
  { name: 'Stapel prüfen: Meldung liegt auf dem Fuß', teil: 'C', datei: JS, alt: ".querySelectorAll('.wpp-stapel-fuss, .wpp-stapel-wort')", neu: ".querySelectorAll('.nichts')" },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  const datei = f.datei || JS, ziel = await mkdtemp(join(tmpdir(), 'wpp-km-gp-')), alt = await readFile(join(WWW, datei), 'utf8'), neu = f.alt ? alt.replace(f.alt, () => f.neu) : alt;
  if (f.alt && neu === alt) { console.log('TOT  ', f.name); tot++; continue; }
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if ('native/' + e !== datei) await symlink(join(WWW, 'native', e), join(ziel, 'native', e)); await writeFile(join(ziel, datei), neu);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', join(root, 'tools/native/test-kurzmeldung.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil, FOTOS: '' }, encoding: 'utf8', timeout: 900000 }), rot = r.status !== 0;
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grundVon(r) : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grundVon(r)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
