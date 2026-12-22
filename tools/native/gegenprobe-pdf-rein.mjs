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
  { name: 'unterschriebene PDF wird angefasst', teil: 'B', datei: REIN, alt: "return nichts('unterschrieben'); }", neu: '}' },
  { name: 'Fehler beim Aufräumen verhindert das Speichern', teil: 'C', datei: REIN, alt: 'catch (e) { melden(e); } return', neu: 'catch (e) { throw e; } return' },
  { name: 'Fehler beim Aufräumen wird verschwiegen', teil: 'C', datei: HUELLE, alt: 'window.WFPPdfRein.beiFehler = warnen;', neu: '' },
  { name: 'Link hält die gelöschte Seite fest', teil: 'D', datei: REIN, alt: '    verweiseKappen(doc, L, bericht, streng);\n', neu: '' },
  { name: 'Lesezeichen-Titel bleibt', teil: 'D', datei: REIN, alt: 'if (tot(f.d) || f.neu', neu: 'if (f.neu' },
  { name: 'Links auf behaltene Seiten gehen verloren', teil: 'D', datei: DOK, alt: 'da0 ? eigene[pc.quelle] : ', neu: '' },
  { name: 'Feldwerte anderer Seiten kommen mit', teil: 'E', datei: REIN, alt: 'if (o instanceof D && !lebendig.has(o)) {', neu: 'if (false) {' },
  { name: 'Formularfeld der gelöschten Seite bleibt im Verzeichnis', teil: 'D', datei: REIN, alt: "if (alleFelder) pruefen(alleFelder, '');", neu: '' },
  { name: 'alte Notiztexte bleiben', teil: 'F', datei: REIN, alt: 'if (!(bericht.objekte || bericht.verweise', neu: 'if (!(bericht.seiten || bericht.verweise' },
  { name: 'aufgehobene Fassung vor der Texterkennung behält die Seite', teil: 'G', datei: DOK, alt: "try { await DB.del('files', d.id + '~vorOcr'); } catch (_) {}", neu: '' },
  { name: 'Bild aus gemeinsamen Ressourcen bleibt', teil: 'H', datei: REIN, alt: '{ ressourcenKuerzen(doc, L, bericht); ab = reste(); }', neu: '' },
  { name: 'sichtbares Bild verloren: Formular ohne eigene Ressourcen übersehen', teil: 'H', datei: REIN, alt: 'k.s.forEach(function (s) { nennt(strom(s), namen); }); if (namen.size > v) offen = true;', neu: '' },
  { name: 'nicht lesbarer Inhalt: trotzdem gekürzt', teil: 'H', datei: REIN, alt: 'throw UNKLAR; return dek', neu: "return ''; if (String(feld(s, 'Filter')) === '/Unbekannt') return ''; return dek" },
  { name: 'Antwort hält fremde Notiz fest', teil: 'I', datei: REIN, alt: "d.delete(N('IRT')); ", neu: '' },
  { name: 'eigene gepackte Datei wird nicht erkannt', teil: 'I', datei: REIN, alt: "if (!eigen) try { eigen = EIGEN.test", neu: 'if (false) try { eigen = EIGEN.test' },
  { name: 'fremde Datei wird umgeschrieben', teil: 'I', datei: REIN, alt: 'uebrig && a.seiten && !a.gepackt; if (!eigen) return r;', neu: 'true;' }
];
// Ohne Browser: Fälle der unabhängigen Abnahme (test-pdf-rein-faelle.mjs, REIN=<sabotierte Datei>)
const OHNE = [
  ['Verweise in fehlerhaften Objekten übersehen', 'roheVerweise(o, L).forEach(function (x) { offen.push(x); });', ''],
  ['Vorlese-Struktur geht bei jeder Löschung oder nie auf Anlass', "if (e[0] === N('Pg')) struktur = true;", ''],
  ['ohne Löschung wird schon gekürzt', 'if (!fort.size && !streng) return;', 'fort.add(seiten[0].node);'],
  ['Trailer-ID vergessen', 't.Encrypt, t.ID]', 't.Encrypt]'],
  ['Notizfenster hält die Notiz', 'an.remove(i); anmerkungen.delete(d); bericht.notizen++; nochmal = true;', ''],
  ['Kästchen ohne /P übersehen', 'fortAnm.add(d); tote.add(d);', ''],
  ['tote Felder in /CO und Aktionen', '} else if (tote.has(holen(x))) { o.remove(i); bericht.verweise++; }', '}'],
  ['Feldname in SubmitForm', 'if (namen.size && AKTION', 'if (false && AKTION'],
  ['XFA bleibt', "form.delete(N('XFA'));", 'void 0;'],
  ['altes Erscheinungsbild bleibt', 'if (form) form.updateFieldAppearances();', ''],
  ['Lesezeichen /SE hält die Struktur', "o.delete(N('SE'));", 'void 0;'],
  ['Aktion /SD hält die Struktur', "o.delete(N('SD'));", 'void 0;'],
  ['Seitenbeschriftung bleibt', "kat.delete(N('PageLabels'));", 'void 0;'],
  ['/Limits verrät den Namen', "k.set(N('Limits'), ctx.obj([a, b]))", 'void 0'],
  ['leerer Ordner bleibt', "|| f.neu && !f.l.length && !f.d.get(N('Dest')) && !f.d.get(N('A'))", ''],
  ['Zielname in kopierten Seiten', 'return !!streng;', 'return false;'],
  ['gemerkte Seitenliste von pdf-lib', 'offen = [doc.catalog.get(w.N(\'Pages\'))];', 'offen = [], x0 = doc.getPages().forEach(function (p) { l.push({ node: p.node }); });'],
  ['festgehaltene Seite wird verschwiegen', 'ok = !r.rest;', 'ok = true;'],
  ['festgehaltene Seite beim Lesen verschwiegen', 'if (bericht.rest || !gleich', 'if (!gleich']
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
{ const quelle = await readFile(join(root, REIN), 'utf8'), ziel = await mkdtemp(join(tmpdir(), 'wpp-rein-ohne-'));
  for (const [name, alt, neu] of OHNE.filter(f => !nur || f[0].includes(nur))) { const s = quelle.replace(alt, () => neu); if (s === quelle) { console.log('TOT  ', name); tot++; continue; } const datei = join(ziel, 'rein.js'); await writeFile(datei, s); const r = spawnSync(process.execPath, ['--test', join(root, 'tools/native/test-pdf-rein-faelle.mjs')], { env: { ...process.env, REIN: datei }, encoding: 'utf8', timeout: 120000 }), g = ((r.stdout || '').match(/not ok \d+ - ([^\n]*)/) || [])[1] || ''; if (r.status) { gefangen++; console.log('ROT  ', name, '— gefangen:', g.slice(0, 110)); } else { durch++; console.log('GRÜN ', name, '— DURCHGERUTSCHT'); } }
  await rm(ziel, { recursive: true, force: true }); }
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
