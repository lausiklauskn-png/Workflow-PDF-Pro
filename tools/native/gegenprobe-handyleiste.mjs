// Gegenprobe zu tools/native/test-handyleiste.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben. NUR_FALL="…" wählt aus.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), VP = 'content="width=device-width,initial-scale=1"';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCD', gruen: true },
  { name: 'Stand 1.0.31: cover im Bündel', teil: 'A', datei: 'index.html', alt: VP, neu: 'content="width=device-width,initial-scale=1,viewport-fit=cover"' },
  { name: 'Klaus: Bedienung auf den Handy-Tasten', teil: 'C', datei: 'index.html', alt: VP, neu: 'content="width=device-width,initial-scale=1,viewport-fit=cover"', grund: /Bedienknöpfe im Rand/ },
  { name: 'Verbund-Karte wieder mit cover', teil: 'A', datei: 'native/pro-verbund.html', alt: 'content="width=device-width, initial-scale=1', neu: 'content="viewport-fit=cover, width=device-width, initial-scale=1' },
  { name: 'Leiste unten ohne sicheren Rand', teil: 'D', datei: 'native/native-dokument.js', alt: "(rand + drunter) + 'px + var(--sicher-unten, 0px))'", neu: "(rand + drunter) + 'px + 0px)'", grund: /env\(\) 48: Abstand/ },
  { name: 'Ränder doppelt gerechnet', teil: 'D', datei: 'assets/style.css', alt: '--sicher-unten:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px))', neu: '--sicher-unten:calc(env(safe-area-inset-bottom,0px) + var(--safe-area-inset-bottom,0px))', grund: /nicht doppelt/ },
  { name: 'Eingebettet doppelt eingerückt', teil: 'D', datei: 'assets/style.css', alt: ':root[data-sicher="aussen"]{', neu: ':root[data-sicher="nie"]{', grund: /eingebettet/ },
  { name: 'Dokument endet unter der Leiste', teil: 'D', datei: 'native/native-dokument.js', alt: "'calc(' + h + 'px + var(--sicher-unten, 0px))'", neu: "h + 'px'", grund: /das Dokument endet/ },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-hl-gp-')); const datei = f.datei || 'index.html', ordner = datei.includes('/') ? datei.split('/')[0] : '';
  for (const e of await readdir(WWW)) if (e !== datei && e !== ordner) await symlink(join(WWW, e), join(ziel, e));
  if (ordner) { await mkdir(join(ziel, ordner)); for (const e of await readdir(join(WWW, ordner))) if (ordner + '/' + e !== datei) await symlink(join(WWW, ordner, e), join(ziel, ordner, e)); }
  const alt = await readFile(join(WWW, datei), 'utf8'), neu = f.alt ? alt.replace(f.alt, f.neu) : alt;
  if (f.alt && neu === alt) { console.log('TOT  ', f.name); tot++; continue; } await writeFile(join(ziel, datei), neu);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', join(root, 'tools/native/test-handyleiste.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil, FOTOS: '' }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0, passt = !f.grund || f.grund.test(r.stdout);
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grundVon(r) : ''); if (rot) durch++; } else if (rot && passt) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grundVon(r)); } else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— FALSCHER GRUND: ' + grundVon(r) : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
