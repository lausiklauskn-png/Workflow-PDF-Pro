// Gegenprobe zu tools/native/test-handyleiste.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben. NUR_FALL="…" wählt aus.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), VP = 'content="width=device-width,initial-scale=1"';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABC', gruen: true },
  { name: 'Stand 1.0.31: cover im Bündel', teil: 'A', datei: 'index.html', alt: VP, neu: 'content="width=device-width,initial-scale=1,viewport-fit=cover"' },
  { name: 'Klaus: Unterleiste auf den Handy-Tasten', teil: 'C', datei: 'index.html', alt: VP, neu: 'content="width=device-width,initial-scale=1,viewport-fit=cover"', grund: /Unterleiste ausfuellen/ },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-hl-gp-')); for (const e of await readdir(WWW)) if (e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  const alt = await readFile(join(WWW, 'index.html'), 'utf8'), neu = f.alt ? alt.replace(f.alt, f.neu) : alt;
  if (f.alt && neu === alt) { console.log('TOT  ', f.name); tot++; continue; } await writeFile(join(ziel, 'index.html'), neu);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', join(root, 'tools/native/test-handyleiste.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil, FOTOS: '' }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0, passt = !f.grund || f.grund.test(r.stdout);
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name); if (rot) durch++; } else if (rot && passt) { gefangen++; console.log('ROT  ', f.name, '— gefangen'); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
