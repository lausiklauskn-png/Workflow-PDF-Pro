// Gegenprobe zu test-pdf-rein.mjs: jede Sabotage muss die Probe ROT machen; die Kontrolle grün. NUR_FALL="…" wählt.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), REIN = 'native/pro-pdf-rein.js', HUELLE = 'native/native-pdf-rein.js', DOK = 'native/native-dokument.js', echt = [REIN, HUELLE, DOK];
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', gruen: true },
  { name: 'Speichern räumt nicht auf (Stand 1.0.30)', teil: 'A', datei: REIN, alt: 'API.letzter = reinigen(this, L);', neu: '' },
  { name: 'Reste werden gezählt, aber nicht entfernt', teil: 'A', datei: REIN, alt: 'ctx.delete(x[0]); ', neu: '' },
  { name: 'alte Datei bleibt in der Ablage', teil: 'B', datei: HUELLE, alt: "await DB.put('files', { id: id, bytes: neu });", neu: '' },
  { name: 'alte Dateien bleiben betroffen', teil: 'B', datei: REIN, alt: 'r.bytes = neu; r.geaendert = true;', neu: '' },
  { name: 'unterschriebene PDF wird angefasst', teil: 'B', datei: REIN, alt: "if (a.unterschrieben) return nichts('unterschrieben');", neu: "if (a.unterschrieben) { r.geaendert = true; return r; }" },
  { name: 'Fehler beim Aufräumen verhindert das Speichern', teil: 'C', datei: REIN, alt: 'catch (e) { melden(e); } return', neu: 'catch (e) { throw e; } return' },
  { name: 'Fehler beim Aufräumen wird verschwiegen', teil: 'C', datei: HUELLE, alt: 'window.WFPPdfRein.beiFehler = warnen;', neu: '' },
  { name: 'Link hält die gelöschte Seite fest', teil: 'D', datei: REIN, alt: '    verweiseKappen(doc, L, bericht);\n', neu: '' },
  { name: 'Lesezeichen-Titel bleibt', teil: 'D', datei: REIN, alt: 'if (tot(d)) { weg++; l = l.concat(unter); } else', neu: '' },
  { name: 'Links auf behaltene Seiten gehen verloren', teil: 'D', datei: DOK, alt: 'da0 ? eigene[pc.quelle] : ', neu: '' },
  { name: 'Feldwerte anderer Seiten kommen mit', teil: 'E', datei: REIN, alt: 'if (!lebendig.has(holen(k.get(i)))) {', neu: 'if (false) {' },
  { name: 'Formularfeld der gelöschten Seite bleibt im Verzeichnis', teil: 'D', datei: REIN, alt: 'while (f.size()) f.remove(f.size() - 1); wurzeln', neu: 'wurzeln' },
  { name: 'alte Notiztexte bleiben', teil: 'F', datei: REIN, alt: 'bericht.verweise || bericht.notizen || ', neu: 'bericht.verweise || ' },
  { name: 'aufgehobene Fassung vor der Texterkennung behält die Seite', teil: 'G', datei: DOK, alt: "try { await DB.del('files', d.id + '~vorOcr'); } catch (_) {}", neu: '' },
  { name: 'Bild aus gemeinsamen Ressourcen bleibt', teil: 'H', datei: REIN, alt: '{ ressourcenKuerzen(doc, L, bericht); ab = reste(); }', neu: '' },
  { name: 'sichtbares Bild verloren: Formular ohne eigene Ressourcen übersehen', teil: 'H', datei: REIN, alt: 'k.s.forEach(function (s) { nennt(strom(s), namen); }); if (namen.size > v) offen = true;', neu: '' },
  { name: 'nicht lesbarer Inhalt: trotzdem gekürzt', teil: 'H', datei: REIN, alt: 'throw UNKLAR; return dek', neu: "return ''; if (String(feld(s, 'Filter')) === '/Unbekannt') return ''; return dek" },
  { name: 'Antwort hält fremde Notiz fest', teil: 'I', datei: REIN, alt: "d.delete(N(k)); if (k === 'IRT')", neu: "if (k === 'IRT')" },
  { name: 'alter Feldinhalt zählt nicht als Anlass', teil: 'I', datei: REIN, alt: 'bericht.felder || bericht.stroeme)', neu: 'false)' },
  { name: 'Vorlese-Struktur geht ohne Anlass verloren', teil: 'I', datei: REIN, alt: 'if (!bericht.verweise) return;', neu: '' },
  { name: 'fremde Datei wird umgeschrieben', teil: 'I', datei: REIN, alt: "if (!EIGEN.test([doc.getProducer(), doc.getCreator()].join(' '))) return r;", neu: '' }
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
