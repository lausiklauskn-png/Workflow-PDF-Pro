// Gegenprobe zu test-pdf-rein.mjs: jede Sabotage muss die Probe ROT machen; die Kontrolle grün. NUR_FALL="…" wählt.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), REIN = 'native/pro-pdf-rein.js', HUELLE = 'native/native-pdf-rein.js', DOK = 'native/native-dokument.js', MARK = 'native/pro-markieren.js', SICH = 'native/native-sicherung.js', STAPEL = 'native/native-stapel.mjs', KARTEN = 'native/native-karten.js', echt = [REIN, HUELLE, DOK, MARK, SICH, STAPEL, KARTEN];
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', gruen: true },
  { name: 'Speichern räumt nicht auf (Stand 1.0.30)', teil: 'A', datei: REIN, alt: 'API.letzter = reinigen(this, L);', neu: '{};' },
  { name: 'Reste werden gezählt, aber nicht entfernt', teil: 'A', datei: REIN, alt: 'ctx.delete(x[0]); ', neu: '' },
  { name: 'alte Datei bleibt in der Ablage', teil: 'B', datei: HUELLE, alt: "await DB.put('files', { id: id, bytes: neu });", neu: '' },
  { name: 'alte Dateien bleiben betroffen', teil: 'B', datei: REIN, alt: 'r.bytes = neu; r.geaendert = true; if (bericht.gemeinsam) { sauber.delete(neu); gemeldet.set(neu, \'gemeinsam\'); } }', neu: '}' },
  { name: 'unterschriebene PDF wird angefasst', teil: 'B', datei: REIN, alt: "return nichts('unterschrieben'); }", neu: '}' },
  { name: 'Fehler beim Aufräumen verhindert das Speichern', teil: 'C', datei: REIN, alt: '} catch (e) { grund0 = \'rest\'; melden(e instanceof Error ? e : new Error(String(e)), ich, r); }\n', neu: '} catch (e) { throw e; }\n' },
  { name: 'Fehler beim Aufräumen wird verschwiegen', teil: 'C', datei: HUELLE, alt: 'sagen(g, offen(), i.fehler, true);', neu: '' },
  { name: 'Link hält die gelöschte Seite fest', teil: 'D', datei: REIN, alt: 'if (!doc.isEncrypted) verweiseKappen(doc, L, bericht, streng);', neu: '' },
  { name: 'Lesezeichen-Titel bleibt', teil: 'D', datei: REIN, alt: 'if (ketteTot(f.d) || f.neu', neu: 'if (f.neu' },
  { name: 'Links auf behaltene Seiten gehen verloren', teil: 'D', datei: DOK, alt: 'da0 ? eigene[pc.quelle] : ', neu: '' },
  { name: 'Feldwerte anderer Seiten kommen mit', teil: 'E', datei: REIN, alt: 'if (o instanceof D && !lebendig.has(o)) {', neu: 'if (false) {' },
  { name: 'Formularfeld der gelöschten Seite bleibt im Verzeichnis', teil: 'D', datei: REIN, alt: "if (alleFelder) pruefen(alleFelder, '');", neu: '' },
  { name: 'alte Notiztexte bleiben', teil: 'F', datei: REIN, alt: 'r.verdacht = !!(bericht.objekte || bericht.verweise', neu: 'r.verdacht = !!(bericht.seiten || bericht.verweise' },
  { name: 'aufgehobene Fassung vor der Texterkennung behält die Seite', teil: 'G', datei: DOK, alt: 'if (vorOcrWeg) try', neu: 'if (false) try' },
  { name: 'Sicherung bekommt die unbereinigte Datei', teil: 'J', datei: SICH, alt: 'if (aus) b = await alsBytes(aus.bytes);', neu: '' },
  { name: 'Sicherung nimmt die aufgehobene Fassung mit', teil: 'J', datei: SICH, alt: 'if (aus.bereinigt || !await rein.vorOcrPasst(d, vb)) vb = null; else', neu: '' },
  { name: 'aufgehobene Fassung ungeprüft in der Sicherung', teil: 'P', datei: SICH, alt: 'vb = v2.grund ? null : await alsBytes(v2.bytes);', neu: '' },
  { name: 'gemeinsame Ressourcen verschwiegen', teil: 'N', datei: REIN, alt: "['XObject', 'Pattern', 'Properties'].forEach", neu: "[].forEach" },
  { name: 'Originalfoto bleibt nach dem Löschen seiner Seite', teil: 'K', datei: DOK, alt: 'if (originalWeg)', neu: 'if (false)' },
  { name: 'Originalfoto fehlt nach Rückgängig', teil: 'K', datei: DOK, alt: "await DB.put('files', st.original);", neu: '' },
  { name: 'Originalfoto geht mit einer anderen Seite', teil: 'K', datei: DOK, alt: 'neuVon[d.originalSeite || 0]', neu: 'neuVon[0]' },
  { name: 'Datei aus dem Eingang bleibt nach dem Löschen einer Seite', teil: 'M', datei: DOK, alt: "if (d.quelle !== 'foto') return d.pages.some(function (_, k) { return neuVon[k] === undefined; });", neu: "if (d.quelle !== 'foto') return false;" },
  { name: 'Sicherung nimmt die Datei aus dem Eingang mit', teil: 'M', datei: SICH, alt: 'if (ob && !altes)', neu: 'if (ob)' },
  { name: 'Vermerk kommt nicht an das Dokument', teil: 'N', datei: HUELLE, alt: 'if (g) { await vermerken(id, g); return; }', neu: 'if (g) return;' },
  { name: 'Vermerk geht beim nächsten Speichern verloren', teil: 'N', datei: HUELLE, alt: "await vermerken(id, r.grund && r.verdacht ? r.grund : '');", neu: "await vermerken(id, '');" },
  { name: 'zwei Meldungen statt einer', teil: 'N', datei: DOK, alt: "P.still++; return Promise", neu: 'P.still += 0; return Promise' },
  { name: 'Warnung fehlt in der Meldung', teil: 'N', datei: DOK, alt: "return g ? text + ' ' + P.satz(g, id) : text;", neu: 'return text;' },
  { name: 'Rückgängig lässt den Vermerk stehen', teil: 'N', datei: DOK, alt: 'window.WPPPdfRein.restVon(d.id) !== st.pdfRest', neu: 'false', /* neuLesen räumt den Vermerk beim Neuöffnen ebenfalls weg: beide Wege aus */ mehr: [{ datei: HUELLE, alt: 'var frei = !r.grund && d && d.pdfRest ?', neu: 'var frei = false ?' }] },
  { name: 'Teilen ohne Frage', teil: 'O', datei: HUELLE, alt: "if (!await fragen(ids)) throw", neu: 'if (false) throw' },
  { name: 'Herunterladen ohne Frage', teil: 'O', datei: HUELLE, alt: "document.addEventListener('click', wacheKnopf, true);", neu: '' },
  { name: 'Sichern ohne Frage', teil: 'O', datei: SICH, alt: "if (welt.WPPPdfRein && !dlg.", neu: 'if (false && !dlg.' },
  { name: 'Sichern fragt doppelt', teil: 'O', datei: SICH, alt: "!dlg.querySelector('[data-rest-hinweis]') && ", neu: '' },
  { name: 'Vermerk reist nicht mit der Sicherung', teil: 'N', datei: SICH, alt: ': { ...d }; if (aus && aus.grund &&', neu: ': { ...d, pdfRest: undefined }; if (false && aus.grund &&' },
  { name: 'Kern führt den Vermerk, die App schreibt daneben', teil: 'N', datei: HUELLE, alt: 'if (kernFragt()) { await window.WFP.pdfRestMerken(id, grund); return; }', neu: '' },
  { name: 'getrennter Brief ohne Vermerk', teil: 'S', datei: STAPEL, alt: 'if (d && window.WFPPdfRein && window.WPPPdfRein &&', neu: 'if (false &&' },
  { name: 'lesbare Kopien ohne Frage', teil: 'S', datei: STAPEL, alt: 'wahl = await P.frageAusgabe(l);', neu: '' },
  { name: 'lesbare Kopien: „Als Bilder“ ohne Wirkung', teil: 'S', datei: STAPEL, alt: "if (wahl === 'bilder') for", neu: 'if (false) for' },
  { name: 'lesbare Kopien: auch der saubere Brief wird Bild', teil: 'S', datei: STAPEL, alt: 'of P.verdaechtig(l))', neu: 'of l)' },
  { name: 'Weitergeben ohne Frage', teil: 'U', datei: DOK, alt: "if (rein && !alt('ohneRestFrage')) {", neu: 'if (false) {' },
  { name: 'Weitergeben mit dem eigenen Fenster statt dem des Kerns', teil: 'U', datei: HUELLE, alt: "if (!kernFragt() || typeof W.pdfRestFrage", neu: "if (true || typeof W.pdfRestFrage" },
  { name: 'Weitergeben: Größe fehlt', teil: 'U', datei: HUELLE, alt: ".filter(function (e) { return e.doc && e.bytes; }));", neu: '.filter(function () { return false; }));' },
  { name: 'Weitergeben: „Als Bilder“ ohne Wirkung', teil: 'U', datei: DOK, alt: "r = await alsBilder(d, bytes, r, bedarf, form); bilder = true;", neu: 'bilder = true;' },
  { name: 'Unterschriftsfeld an der Lage der alten Seite', teil: 'U', datei: DOK, alt: "sigLage = alt('sigAlteLage') ? d.pages : null;", neu: 'sigLage = d.pages;' },
  { name: 'Arabisch als Bilder über den Exporter des Kerns', teil: 'U', datei: DOK, alt: "if (bedarf === 'arabisch' && form === 'fest') return (await W", neu: 'if (false) return (await W' },
  { name: 'Beim Teilen Hinweis und Frage', teil: 'N', datei: HUELLE, alt: '|| beimLesen && kernFragt()', neu: '' },
  { name: 'neu gebaute, saubere Ausgabe fragt trotzdem', teil: 'V', datei: HUELLE, alt: "if (e.neu && (g === 'angehaengt' || g === 'unterschrieben')) g = '';", neu: '' },
  { name: 'unterschriebenes Original geht ohne Frage hinaus', teil: 'V', datei: HUELLE, alt: "if (e.neu && (g === 'angehaengt'", neu: "if ((g === 'angehaengt'" },
  { name: 'Marke fehlt auf der Karte', teil: 'U', datei: KARTEN, alt: "&& k.querySelector('[data-pdf-rest]') ? 'rest'", neu: "&& false ? 'rest'" },
  { name: 'Marke fehlt im Dokumentkopf', teil: 'U', datei: DOK, alt: "&& kopf.querySelector('#edPruefung [data-pdf-rest]')) st", neu: '&& false) st' },
  { name: 'Vermerk der Kopie geht beim Lesen verloren', teil: 'T', datei: HUELLE, alt: 'vorher: d && d.pdfRest && d.pdfRest.grund || geerbt(d) || undefined', neu: 'vorher: undefined' },
  { name: 'Übersetzung erbt den Vermerk nicht', teil: 'R', datei: HUELLE, alt: '|| geerbt(d) ||', neu: '||' },
  { name: 'entfernte Notiz bleibt als Objekt in der Datei', teil: 'L', datei: MARK, alt: 'weg0.forEach(function (x) { doc.context.delete(x); });', neu: '' }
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
  ['festgehaltene Seite wird verschwiegen', "r.rest && 'rest', ", ''],
  ['festgehaltene Seite beim Lesen verschwiegen', 'if (bericht.rest || !gleich', 'if (!gleich'],
  ['Antwort auf eine Notiz einer anderen Seite', "d.delete(N('IRT')); ", ''],
  ['Folgeaktion verrät den Titel', 'if (ketteTot(f.d)', 'if (tot(f.d)'],
  ['Seite ohne /Type übersehen', "return !!o.get(w.N('MediaBox'))", "return false && !!o.get(w.N('MediaBox'))"],
  ['eigene Kennung nicht erkannt', 'eigen = a.eigen || a.kennung ||', 'eigen = a.eigen ||'],
  ['angehängte Änderung an eigener Datei übersehen', 'if (a.angehaengt && !a.kennung) return', 'if (a.angehaengt) return'],
  ['fremdes /P gilt als gelöschte Seite', 'lose.add(z); d.delete', 'void 0; if (0) d.delete'],
  ['Gegenprüfung blind für Ressourcen', "['MediaBox', 'CropBox', 'Rotate', 'Resources']", "['MediaBox', 'CropBox', 'Rotate']"],
  ['Fehlalarm bei verschachtelten Formularen', 'if (istStrom(o)) lesen(strom(o), r);', ''],
  ['gemeinsame Ressourcen nicht gemeldet', "return bericht.gemeinsam ? nichts('gemeinsam') : r;", 'return r;'],
  ['Schriftdatei hinter dem Syntaxfehler nicht verglichen: Bereinigen scheitert am Leerraum', 'zeichen(o.data).trim()', 'zeichen(o.data)'],
  ['angehängte Änderungen mit verwaister Seite verschwiegen', "return !da.has(x[0]) && inhalt(x[1]); })) return true;", 'return false; })) return true;'],
  ['überschriebener Inhalt verschwiegen', 'if (neu(m[1], c, strom)) return true;', 'neu(m[1], c, strom);'],
  ['jede angehängte Änderung gemeldet', 'if (vor && (vor === true', 'if (letzte.has(k) && (true'],
  ['Grund beim Speichern nicht gemeldet', 'if (API.melden) API.melden(g,', 'if (false) API.melden(g,'],
  ['gepackte eigene Datei mit fremdem Kopf nicht erkannt', 'if (!eigen) try { eigen = EIGEN.test', 'if (false) try { eigen = EIGEN.test'],
  ['Geschwister fremder Felder bleiben', '{ k.remove(i); tote.add(o); bericht.verweise++; } } });\n    if (!fort.size', '{ } } });\n    if (!fort.size'],
  ['Felder im Verzeichnis werden mitgekürzt', 'imVerzeichnis.add(fd);', ''],
  ['Muster und Ebenen verschwiegen', "['XObject', 'Pattern', 'Properties'].forEach", "['XObject'].forEach"],
  ['Type3-Schrift verschwiegen', "rest(v) && w.art(v, 'Subtype') === '/Type3'", 'false'],
  ['weiche Maske verschwiegen', "rest(v) && feld(v, 'SMask') instanceof D", 'false'],
  ['Ebenenname im Dokument verschwiegen', 'if (oc instanceof A) oc', 'if (false) oc'],
  ['Fehlalarm Verlaufsmuster', 'istStrom = function (o) { return !!o && !(o instanceof D) && o.dict instanceof D;', 'istStrom = function (o) { return !!o && !!w.dict(o);'],
  ['nur die eigene Seite zählt', "Pattern: /", "Pattern0: /"],
  ['Objektströme bei angehängten Änderungen übersehen', "if (strom && /\\/Type\\s*\\/ObjStm/", 'if (false && /ObjStm/'],
  ['gleicher Inhalt gilt als Früheres', "text.indexOf(vor) < 0", 'true'],
  ['verschlüsselt mit Früherem verschwiegen', "r.verdacht = fruehereInhalte(b, doc, L); return r;", 'return r;'],
  ['unlesbar mit Früherem verschwiegen', 'try { r.verdacht = ueberschrieben(b, L); }', 'try { }'],
  ['früherer Grund wird nicht wieder gesucht', "|| o.vorher === 'gemeinsam')) gemeinsamePruefen", ')) gemeinsamePruefen'],
  ['Formular mit demselben Verzeichnis verschwiegen', 'innere.add(eig), ', ''],
  ['Original mit loser Technik wird umgeschrieben', 'if (!(bericht.seiten || bericht.verweise', 'if (false && !(bericht.seiten || bericht.verweise'],
  ['derselbe Text noch einmal gilt als Inhalt', 'return bekannt.some(function (x) { return x.indexOf(t) >= 0; });', 'return false;'],
  ['Zeichentabelle gilt als Inhalt', 'if (/begincmap|beginbf(?:char|range)/.test(t)) return;', ''],
  ['alter Text im losen Erscheinungsbild bleibt', 'text ? !kennt(text) :', 'text ? false :'],
  ['Hex-Text nicht gelesen', "aus += m[1] != null ? m[1]", "aus += m[1] != null ? '' && m[1]"],
  ['lose Zeichnung bleibt', '|| t.length > 1000', ''],
  ['loses Bild bleibt', "if (art === '/Image') { n++; return; }", "if (art === '/Image') return;"],
  ['Fehlalarm: zweite Fassung der Seite bei Unterschrift', 'if (a.angehaengt) r.verdacht = uebrig || !!o.geaendert;', ''],
  ['falsches /P und Link: Seite bleibt still', "&& !mein.has(x[1]); }).length; delete bericht.lose;", "&& !mein.has(x[1]) && !bericht.lose.has(x[1]); }).length; delete bericht.lose;"],
  ['Bytes als windows-1252 gelesen', 'String.fromCharCode.apply(null, b.subarray(i, i + 32768))', "new TextDecoder('latin1').decode(b.subarray(i, i + 32768))"],
  ['Eintrag weder Bild noch Formular verschwiegen', "if (['/Image', '/Form'].indexOf(w.art(v, 'Subtype')) < 0) bericht.gemeinsam++;", ''],
  ['fremde Datei wird umgeschrieben', 'if (!eigen) { r.verdacht = false; return r; }', ''],
  ['bytes() meldet doppelt', 'if (doc.__wfpStill) return;', '']
];
const NATIV = [
  ['fasst WPPDateiFolge trotz { zurueckschreiben: false } an', "!API.zurueckschreiben || typeof", 'typeof'],
  ['Fehler statt Lesen ohne WPPDateiFolge', " || typeof window.WPPDateiFolge !== 'function'", ''],
  ['Hinweis nicht abschaltbar', '!API.hinweis || ', ''],
  ['Hinweis bei jedem Lesen', 'gewarnt[s] = true;', ''],
  ['Rückmeldung an die App fehlt', 'if (API.melden) API.melden(grund', 'if (false) API.melden(grund'],
  ['Grund nach dem ersten Lesen vergessen', "sagen(m.slice(z.length + 1), id, null, false, true); return b;", 'return b;']
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-rein-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  let lebt = true; for (const rel of echt) { let s = await readFile(join(WWW, rel), 'utf8'); for (const x of [f, ...(f.mehr || [])]) if (x.datei === rel) { const v = s; s = s.replace(x.alt, () => x.neu); lebt = lebt && s !== v; } await writeFile(join(ziel, rel), s); }
  if (!lebt) { console.log('TOT  ', f.name); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-pdf-rein.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil || '' }, encoding: 'utf8', timeout: 300000 }), rot = r.status !== 0, grund = rot ? grundVon(r) : '';
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grund : ''); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund.slice(0, 140)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
for (const [liste, rel, env] of [[OHNE, REIN, 'REIN'], [NATIV, HUELLE, 'NATIV']]) { const quelle = await readFile(join(root, rel), 'utf8'), ziel = await mkdtemp(join(tmpdir(), 'wpp-rein-ohne-'));
  for (const [name, alt, neu] of liste.filter(f => !nur || f[0].includes(nur))) { const s = quelle.replace(alt, () => neu); if (s === quelle) { console.log('TOT  ', name); tot++; continue; } const datei = join(ziel, 'rein.js'); await writeFile(datei, s); if (spawnSync(process.execPath, ['--check', datei]).status) { console.log('TOT  ', name, '— nur ein Schreibfehler'); tot++; continue; }
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-pdf-rein-faelle.mjs')], { env: { ...process.env, [env]: datei }, encoding: 'utf8', timeout: 120000 }), g = r.status ? (((r.stdout || '').match(/not ok \d+ - ([^\n]*)/) || [])[1] || '').slice(0, 60) + ': ' + grundVon(r, 100) : ''; if (r.status) { gefangen++; console.log('ROT  ', name, '— gefangen:', g); } else { durch++; console.log('GRÜN ', name, '— DURCHGERUTSCHT'); } }
  await rm(ziel, { recursive: true, force: true }); }
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
