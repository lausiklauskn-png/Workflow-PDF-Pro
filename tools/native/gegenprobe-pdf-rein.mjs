// Gegenprobe zu test-pdf-rein.mjs: jede Sabotage muss die Probe ROT machen; die Kontrolle grün. NUR_FALL="…" wählt.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), REIN = 'native/pro-pdf-rein.js', HUELLE = 'native/native-pdf-rein.js', DOK = 'native/native-dokument.js', echt = [REIN, HUELLE, DOK];
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', gruen: true },
  { name: 'Speichern räumt nicht auf (Stand 1.0.30)', teil: 'A', datei: HUELLE, alt: 'window.WFPPdfRein.speichernUmhuellen(window.PDFLib);', neu: '' },
  { name: 'Reste werden gezählt, aber nicht entfernt', teil: 'A', datei: REIN, alt: 'ctx.delete(x[0]); ', neu: '' },
  { name: 'alte Dateien bleiben betroffen', teil: 'B', datei: REIN, alt: 'if (!r.seiten && !r.verweise && !r.notizen) return gleich;', neu: 'return gleich;' },
  { name: 'alte Datei bleibt in der Ablage', teil: 'B', datei: HUELLE, alt: "await DB.put('files', { id: id, bytes: neu });", neu: '' },
  { name: 'unterschriebene PDF wird angefasst', teil: 'B', datei: REIN, alt: "if (t.indexOf('/ByteRange') >= 0) return { unterschrieben: true };", neu: "if (t.indexOf('/ByteRange') >= 0) return b.length > 0 && (function () { throw new Error('angefasst'); })();" },
  { name: 'Fehler beim Aufräumen verhindert das Speichern', teil: 'C', datei: REIN, alt: 'catch (e) { melden(e); } return', neu: 'catch (e) { throw e; } return' },
  { name: 'Fehler beim Aufräumen wird verschwiegen', teil: 'C', datei: HUELLE, alt: 'window.WFPPdfRein.beiFehler = warnen;', neu: '' },
  { name: 'Link hält die gelöschte Seite fest', teil: 'D', datei: REIN, alt: "if (!alt('nurWaisen')) verweiseKappen(doc, L, bericht);", neu: '' },
  { name: 'Lesezeichen-Titel bleibt', teil: 'D', datei: REIN, alt: 'if (tot(d)) { weg++; l = l.concat(unter); } else', neu: '' },
  { name: 'Links auf behaltene Seiten gehen verloren', teil: 'D', datei: DOK, alt: 'da0 ? eigene[pc.quelle] : ', neu: '' },
  { name: 'Feldwerte anderer Seiten kommen mit', teil: 'E', datei: REIN, alt: 'if (!lebendig.has(holen(k.get(i)))) {', neu: 'if (false) {' },
  { name: 'Formularfeld der gelöschten Seite bleibt im Verzeichnis', teil: 'D', datei: REIN, alt: 'while (f.size()) f.remove(f.size() - 1); wurzeln', neu: 'wurzeln' },
  { name: 'alte Notiztexte bleiben', teil: 'F', datei: REIN, alt: ' && !r.notizen) return gleich;', neu: ') return gleich;' }
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-rein-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  let lebt = true; for (const rel of echt) { let s = await readFile(join(WWW, rel), 'utf8'); if (f.datei === rel) { const v = s; s = s.replace(f.alt, () => f.neu); lebt = s !== v; } await writeFile(join(ziel, rel), s); }
  if (!lebt) { console.log('TOT  ', f.name); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', join(root, 'tools/native/test-pdf-rein.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil || '' }, encoding: 'utf8', timeout: 300000 }), rot = r.status !== 0, grund = ((r.stdout || '').match(/error: [|'-]*\s*([^\n]*)/) || [])[1] || '';
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grund : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund.slice(0, 140)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
