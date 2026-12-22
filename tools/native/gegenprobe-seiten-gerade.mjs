// Gegenprobe zu test-seiten-gerade.mjs: jede Sabotage muss die Probe ROT machen. Schalter (GERADE_ALT) oder Bündelkopie. NUR_FALL="…" wählt.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), DOK = 'native/native-dokument.js';
const SG = 'native/native-seiten-gerade.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABC', gruen: true },
  { name: 'Drehung falsch herum', teil: 'A', datei: SG, alt: 'var a = -grad * Math.PI / 180, c', neu: 'var a = grad * Math.PI / 180, c' },
  { name: 'digitale Seiten werden mitgedreht', teil: 'A', schalter: { auchDigitale: true } },
  { name: 'Markierungen bleiben zurück', teil: 'A', schalter: { ohneAnmerkungen: true } },
  { name: 'Rand weiß statt Papierton', teil: 'A', datei: SG, alt: '(papier || [1, 1, 1])', neu: '[1, 1, 1]' },
  { name: 'Feld bleibt stehen', teil: 'A', datei: DOK, alt: "if (p.fein && !alt('felderNichtDrehen')) r =", neu: 'if (false) r =' },
  { name: 'alte Bilder bleiben in der Datei', teil: 'A', datei: DOK, alt: "if (!alt('waisenBleiben')) waisenWeg(doc);", neu: '' },
  { name: '„Fertig“ übernimmt das Geradeziehen nicht', teil: 'A', datei: DOK, alt: '!p.dreh && !p.fein; })) { zu();', neu: '!p.dreh; })) { zu();' },
  { name: 'Formularfelder in der Datei nicht beachtet', teil: 'B', datei: SG, alt: "a.subtype === 'Widget'", neu: 'false' },
  { name: 'zweiter Tipp nimmt nicht zurück', teil: 'B', datei: DOK, alt: 'if (einzeln && liste[0].fein) {', neu: 'if (false) {' },
  { name: 'Ecken der Schrift bleiben liegen', teil: 'C', datei: SG, alt: 'if (!Array.isArray(e) || e.length !== 8) {', neu: 'if (true) {' }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-sa-gp-')), echt = [SG, DOK];
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of echt) { let s = await readFile(join(WWW, rel), 'utf8'); if (f.datei === rel) { const v = s; s = s.replace(f.alt, f.neu); if (s === v) throw new Error('toter Anker: ' + f.name); } await writeFile(join(ziel, rel), s); }
  return ziel;
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
const lauf = FAELLE.filter(f => !nur || f.name.includes(nur));
for (const f of lauf) {
  let ziel; try { ziel = await kopie(f); } catch (e) { console.log('TOT  ', f.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', join(root, 'tools/native/test-seiten-gerade.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: f.teil, GERADE_ALT: JSON.stringify(f.schalter || {}) }, encoding: 'utf8', timeout: 600000 });
  const rot = r.status !== 0, grund = ((r.stdout || '').match(/error: [|'-]*\s*([^\n]*)/) || [])[1] || '';
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund.slice(0, 140)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
