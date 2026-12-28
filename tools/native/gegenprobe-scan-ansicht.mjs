// Gegenprobe zu test-scan-ansicht.mjs: jede Sabotage muss die Probe ROT machen. Schalter (SCAN_ALT) oder Bündelkopie. NUR_FALL="…" wählt.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), JS = 'native/native-scan-ansicht.js', CSS = 'native/native-scan-ansicht.css', GER = 'native/native-scan-gerade.js', DOK = 'native/native-dokument.js', DCSS = 'native/native-dokument.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGHIJKLMO', gruen: true },
  { name: 'altes Scan-Fenster', teil: 'B', schalter: { altesFenster: true } },
  { name: 'Fuß des Kerns wieder zu sehen', teil: 'B', datei: CSS, alt: '.wpp-scan > .scan-fuss, .wpp-scan > .scan-leiste,', neu: '.wpp-scan > .scan-leiste,' },
  { name: 'Tafel liegt über dem Bild', teil: 'B', datei: DOK, alt: "gastSeite(p.seite === 'l' ? 'l' : 'r', uw + 6);", neu: '' },
  { name: 'ohne Seite nicht ausgegraut', teil: 'B', datei: JS, alt: 'aus = !p || !p.ecken, w = el', neu: 'aus = false, w = el' },
  { name: '✦ schwebt über dem Scan', teil: 'B', datei: CSS, alt: 'body.scan-offen #cp-stern { display: none !important; }', neu: '' },
  { name: 'Eckgriffe dick wie im Kern', teil: 'B', datei: CSS, alt: '.wpp-scan .scan-griff { background: none; border: 0; box-shadow: none; }', neu: '' },
  { name: 'Qualitäten brechen um', teil: 'B', datei: CSS, alt: '.wpp-sa-stufen { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }', neu: '.wpp-sa-stufen { display: grid; grid-template-columns: 1fr 1fr; }' },
  { name: 'graue Wolken (Filter des Kerns)', teil: 'C', schalter: { kernFilter: true } },
  { name: 'Farben gehen verloren', teil: 'C', datei: JS, alt: "ebnen(img, modus === 'grau')", neu: 'ebnen(img, true)' },
  { name: 'Regler tot', teil: 'C', datei: JS, alt: "k.value = i.value; k.dispatchEvent(new Event('input')); k.dispatchEvent(new Event('change'));", neu: '' },
  { name: 'vergrößert nur die grobe Vorschau', teil: 'D', schalter: { vorschauGrob: true } },
  { name: 'Spreizen tot', teil: 'D', datei: JS, alt: 'sp = { d: ab(e), z: zoom }; e.preventDefault();', neu: '' },
  { name: 'Ausgabe aus dem verkleinerten Foto', teil: 'E', schalter: { ohneOriginal: true } },
  { name: 'kleines Foto hochgerechnet', teil: 'E', schalter: { hochrechnen: true } },
  { name: 'Qualität nicht gemerkt', teil: 'E', datei: JS, alt: 'merken({ dpi: d });', neu: '' },
  { name: '„Durchsuchbar“ folgt dem OCR-Schalter nicht', teil: 'E', datei: JS, alt: 'return !window.WPPOcr || window.WPPOcr.an();', neu: 'return true;' },
  { name: 'Textebene fehlt', teil: 'E', datei: JS, alt: 'if (st.durchsuchbar && s.ocr) s.ocr.zeilen', neu: 'if (false) s.ocr.zeilen' },
  { name: 'Fehler beim Fertigstellen verliert den Scan', teil: 'F', datei: JS, alt: "try { if (s.seiten.length > 1 && !s.abgelegt) await ablegen(b); await o.fertig(b, { name: s.name, id: s.abgelegt || null }); SC().schliessen();", neu: "SC().schliessen(); try { await o.fertig(b, { name: s.name, id: null });" },
  { name: 'Leiste bleibt beim Scanner', teil: 'F', datei: JS, alt: /window\.WPPDokument\.leisteGast\(null\);/g, neu: '' },
  { name: 'Stapel erfährt nichts vom Scan', teil: 'F', datei: JS, alt: 'if (s.seiten.length > 1 && !s.abgelegt) await ablegen(b);', neu: '' },
  { name: '× verwirft ohne Frage', teil: 'G', datei: JS, alt: 's.wppStand !== standJetzt() && !await', neu: 'false && !await' },
  { name: '× fragt auch nach dem Ablegen', teil: 'G', datei: JS, alt: 's.wppStand = standJetzt(); return true;', neu: 'return true;' },
  { name: 'zweimal Laden legt doppelt ab', teil: 'G', datei: JS, alt: "s.opt.ablegen(b, { name: s.name, id: s.abgelegt || null }); s.wppStand", neu: "s.opt.ablegen(b, { name: s.name, id: null }); s.wppStand" },
  { name: 'Zurück geht am Scan vorbei', teil: 'G', datei: JS, alt: 'nav.__wppScan = true;', neu: 'return;' },
  { name: 'Bild rückt nicht mit der Leiste', teil: 'H', datei: CSS, alt: 'calc(var(--wpp-pl-l, 0px) + var(--wpp-unter-l, 0px))', neu: '0px' },
  { name: 'Maus darüber: nichts größer', teil: 'H', datei: DCSS, alt: 'svg { transform: scale(1.2); }', neu: 'svg { }' },
  { name: 'Reihenfolge nicht erreichbar', teil: 'I', datei: CSS, alt: '.wpp-scan.wpp-sa-folge > .scan-leiste { display: flex;', neu: '.wpp-scan.wpp-sa-folge > .scan-leiste {' },
  { name: 'RU: Tafel deutsch', teil: 'I', datei: JS, alt: "['de', 'en', 'ru', 'ar'].indexOf(String(document", neu: "['de', 'en', 'xx', 'ar'].indexOf(String(document" },
  { name: 'Pfeile der Reihenfolge zu klein', teil: 'J', datei: CSS, alt: '.wpp-scan .scan-daumen-k button { min-width: 1.75rem; min-height: 1.75rem; }', neu: '' },
  { name: 'Format-Hinweis fehlt', teil: 'J', datei: JS, alt: 'hinweis.hidden = !ist;', neu: 'hinweis.hidden = true;' },
  { name: 'niedrig: Leiste mit Wörtern, unten abgeschnitten', teil: 'J', datei: CSS, alt: '@media (max-height: 340px)', neu: '@media (max-height: 34px)' },
  { name: 'niedrig: Blatt angeschnitten', teil: 'J', datei: JS, alt: 'Math.min(1, (b.clientHeight - 8) / rh)', neu: '1' },
  { name: 'Reihenfolge unter der Tafel', teil: 'J', datei: CSS, alt: 'calc(var(--wpp-pl-u, 0px) + var(--wpp-unter-u, 0px)) calc(var(--wpp-pl-l, 0px) + var(--wpp-unter-l, 0px)); min-width: 0; }', neu: 'var(--wpp-pl-u, 0px) var(--wpp-pl-l, 0px); }' },
  { name: 'Tafel wächst unter den Rand', teil: 'J', datei: DOK, alt: 'if (tafel.offsetHeight !== unterHoch) requestAnimationFrame(unterLage);', neu: '' },
  { name: 'Serie bleibt schief', teil: 'K', schalter: { schief: true } },
  { name: 'Textblock gilt als Blatt (Einzugscan)', teil: 'K', schalter: { randRaten: true } },
  { name: 'gerade in die falsche Richtung', teil: 'K', datei: GER, alt: 'a = grad * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);\n    return [[0, 0]', neu: 'a = -grad * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);\n    return [[0, 0]' },
  { name: 'Zeichnung wird gedreht', teil: 'K', datei: GER, alt: 'SCHARF = 1.25', neu: 'SCHARF = 0.5' },
  { name: 'zu steile Seite ohne Hinweis', teil: 'K', datei: GER, alt: 'steil(beide[0].g) || steil(beide[1].g)', neu: 'false' },
  { name: 'Rand der gedrehten Seite nicht gefüllt', teil: 'L', datei: GER, alt: 'd[q] = t[0]; d[q + 1] = t[1]; d[q + 2] = t[2];', neu: '' },
  { name: 'Ecken ohne Raster', teil: 'L', datei: JS, alt: 'eckenRaster(b);', neu: '' },
  { name: 'Regler wirkt nicht aufs Bild', teil: 'L', datei: JS, alt: 'winkelNeu(p, { grad: Math.round(-i.value * 100) / 100 });', neu: '' },
  { name: '„Für alle“ tot', teil: 'L', datei: JS, alt: 'winkelNeu(x, g && Object.assign({}, g));', neu: '' },
  { name: 'Streifen mit falschem Anschluss', teil: 'M', datei: JS, alt: 'if (davor) t.set(davor, 0);', neu: '' },
  { name: 'große Vorschaubilder bleiben', teil: 'M', schalter: { grosseVorschau: true } },
  { name: 'gezeigte Seite aus dem kleinen Bild', teil: 'M', datei: JS, alt: "p._vk = null; if (ST().ansicht === 'ergebnis') { SC().zeichne(); return; }", neu: '' },
  { name: 'Tafel rückt nach dem Ändern des Fensters erst Bilder später nach', teil: 'N', datei: 'native/native-dokument.js', alt: 'if (gast && unter) leisteLage();', neu: '' },
  { name: 'Dokument unter dem Scanner wird mitgezeichnet', teil: 'O', datei: CSS, alt: ':is(#sc-ed, #sc-bib) { visibility: hidden !important; }', neu: ':is(#sc-bib) { visibility: hidden !important; }' },
  { name: 'Dokument unter dem Scanner weggenommen', teil: 'O', datei: CSS, alt: ':is(#sc-ed, #sc-bib) { visibility: hidden !important; }', neu: ':is(#sc-ed, #sc-bib) { display: none !important; }' },
  { name: 'Dokument fehlt auch beim Fertigstellen', teil: 'O', datei: CSS, alt: 'body:has(> .scan.wpp-scan:not([hidden]))', neu: 'body:has(> .scan.wpp-scan)' },
  { name: 'Schreibmarke nach dem Scan weg', teil: 'O', datei: JS, alt: 'if (s.wppZurueck) s.wppZurueck();', neu: '' },
  { name: 'keine Speichergrenze', teil: 'M', schalter: { ohneGrenze: true } },
  { name: 'gröber, aber nicht gesagt', teil: 'M', datei: JS, alt: "dateiName() + '.pdf', knappText()]", neu: "dateiName() + '.pdf']" }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-sa-gp-')), echt = [JS, CSS, GER, DOK, DCSS];
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of echt) { let s = await readFile(join(WWW, rel), 'utf8'); if (f.datei === rel) { const v = s; s = s.replace(f.alt, f.neu); if (s === v) throw new Error('toter Anker: ' + f.name); } await writeFile(join(ziel, rel), s); }
  return ziel;
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
const lauf = FAELLE.filter(f => !nur || f.name.includes(nur));
for (const f of lauf) {
  let ziel; try { ziel = await kopie(f); } catch (e) { console.log('TOT  ', f.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-scan-ansicht.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: f.teil, SCAN_ALT: JSON.stringify(f.schalter || {}) }, encoding: 'utf8', timeout: 600000 });
  const rot = r.status !== 0, grund = rot ? grundVon(r) : '';
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund.slice(0, 140)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
