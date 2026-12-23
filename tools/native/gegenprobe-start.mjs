// Gegenprobe zu tools/native/test-start.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www');
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'AB', gruen: true },
  { name: 'alte Oberfläche blitzt auf', teil: 'A', datei: 'native/native-bibliothek.css', alt: 'html[data-wpp-start] body { visibility: hidden; }', neu: '' },
  { name: 'andere Farbe beim Start', teil: 'A', datei: 'native/native-bibliothek.css', alt: 'html[data-wpp-start] { background: #f4f5f8; }', neu: 'html[data-wpp-start] { background: #333; }' },
  { name: 'ohne Sicherung: Seite bleibt leer', teil: 'B', datei: 'native/native-demo.js', alt: "addEventListener('load', () => setTimeout(zeigen, 300)); setTimeout(zeigen, 8000);", neu: '' },
];
let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE) {
  const datei = f.datei || 'native/native-demo.js', ziel = await mkdtemp(join(tmpdir(), 'wpp-st-gp-')), alt = await readFile(join(WWW, datei), 'utf8'), neu = f.alt ? alt.replace(f.alt, () => f.neu) : alt;
  if (f.alt && neu === alt) { console.log('TOT  ', f.name); tot++; continue; }
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if ('native/' + e !== datei) await symlink(join(WWW, 'native', e), join(ziel, 'native', e)); await writeFile(join(ziel, datei), neu);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-start.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil }, encoding: 'utf8', timeout: 300000 }), rot = r.status !== 0;
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grundVon(r) : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grundVon(r)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
