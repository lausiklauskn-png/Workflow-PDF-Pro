// Gegenprobe zu tools/native/test-ocr-knopf.mjs: jede Sabotage (alter Stand oder ein Riegel weg) muss die Probe ROT machen.
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur die geänderte Datei echt), fährt den zuständigen Teil der Probe.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Kontrolle: das unveränderte Bündel muss grün sein.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www');
// Ab Kern 1.2.13 merkt sich der Kern die Ecken selbst und dreht den Suchtreffer selbst: Kern und Hülle decken einander. Fällt nur ein Riegel weg,
// ist nichts zu sehen; die Sabotage nimmt darum beide weg.
const KERN_ECKEN = { datei: 'assets/app.js', alt: 'if (wo.schrift && Math.abs(wo.schrift.winkel) >= 0.05) items', neu: 'if (false) items' };
const KERN_FUND = { datei: 'assets/app.js', alt: 'if (g) { el.style.left', neu: 'if (false) { el.style.left' };
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'B', datei: null, gruen: true },
  { name: 'alter Stand: kein Knopf OCR im Bündel', teil: 'B', datei: 'index.html', alt: /<script defer src="native\/native-ocr\.js[^"]*"><\/script>\n?/, neu: '' },
  // Seit 1.0.30 ersetzt native-ocr.js Datei und Seitentext über dateiMitText (ohne Lücke im Fach „texte“) – Anker sinngemäß nachgezogen.
  { name: 'Textschicht wird nicht gespeichert', teil: 'C', datei: 'native/native-ocr.js', alt: 'await dateiMitText(DB, id, neu, rec);', neu: 'return null;' },
  // Gleiche Absicht wie vorher („Seitentext der Suche nicht wieder eingesetzt“): die Datei über DB.putFile ersetzen, das Fach „texte“ geht dabei weg.
  { name: 'Seitentext der Suche nicht wieder eingesetzt', teil: 'C', datei: 'native/native-ocr.js', alt: 'await dateiMitText(DB, id, neu, rec);', neu: 'await DB.putFile(id, neu);' },
  { name: 'offenes Dokument behält die alte Datei', teil: 'C', datei: 'native/native-ocr.js', alt: 'S.bytes = neu;', neu: '' },
  { name: 'keine Fortschrittszeile', teil: 'C', datei: 'native/native-ocr.js', alt: 'form.after(zeile);', neu: '' },
  { name: 'Aus weist die Arbeitskraft nicht ab', teil: 'D', datei: 'native/native-ocr.js', alt: 'if (!an()) { stand.abgewiesen++;', neu: 'if (false) { stand.abgewiesen++;' },
  { name: 'Tipp auf An liest nicht nachträglich', teil: 'D', datei: 'native/native-ocr.js', alt: 'if (ja) void nachtraeglich();', neu: '' },
  { name: 'kein Hybrid: schlecht gelesene Seite bleibt „Schnell“', teil: 'E', datei: 'native/native-ocr.js', alt: 'function schlecht(data, tinte) {', neu: 'function schlecht(data, tinte) { return false;' },
  { name: 'Hybrid ohne Folge-Regel (nach 2 schlechten nicht gleich „Genau“)', teil: 'E', datei: 'native/native-ocr.js', alt: 'if (window.__wppOcrHybridAlt) return false;', neu: 'return false;' },
  { name: '„Schnell las nichts“ zählt nicht als schlecht', teil: 'E', datei: 'native/native-ocr.js', alt: 'if (w.length < FAST_NICHTS', neu: 'if (false' },
  { name: 'Lesekern-Anschluss überhört den erzwungenen Leser', teil: 'E', datei: 'native/native-lesekern.js', alt: "if (e === 'paddle' || e === 'tesseract') return e;", neu: '' },
  // Neue Bibliothek (21.12.2026): der Knopf steht als Kachel in der Kopfleiste (#wppOcrPlatz aus native-bibliothek.js).
  { name: 'Knopf nicht in seiner Kachel (bleibt im verborgenen Kopf)', teil: 'F', datei: 'native/native-ocr.js', alt: 'var ziel = platz || (neu ? rechts : (schmal && netz ? netz : rechts));', neu: 'var ziel = neu ? rechts : (schmal && netz ? netz : rechts);' },
  { name: 'Handy: Knopf in der Leiste des Knotens statt in seiner Kachel', teil: 'F', datei: 'native/native-ocr.js', alt: 'var ziel = platz || (neu ? rechts : (schmal && netz ? netz : rechts));', neu: 'var ziel = schmal && netz ? netz : (platz || rechts);' },
  { name: 'Name nennt den Zustand statt der Handlung', teil: 'B', datei: 'native/native-ocr.js', alt: "tut = ja ? L('Texterkennung ausschalten', 'Turn text recognition off') : L('Texterkennung einschalten', 'Turn text recognition on');", neu: "tut = ja ? L('Texterkennung an', 'on') : L('Texterkennung aus', 'off');" },
  { name: 'roter Rahmen (widerspricht „an“)', teil: 'B', datei: 'native/native-ocr.js', alt: 'border:2px solid var(--linie,#dfe2e8);', neu: 'border:1.5px solid var(--rot,#E0231B);' },
  { name: 'Lampe wieder klein (9 px)', teil: 'B', datei: 'native/native-ocr.js', alt: 'width:11px;height:11px;', neu: 'width:9px;height:9px;' },
  { name: 'Rahmen wechselt mit dem Zustand', teil: 'B', datei: 'native/native-ocr.js', alt: "'.wpp-ocr-knopf:hover{background:#fff}',", neu: "'.wpp-ocr-knopf:hover{background:#fff}','.wpp-ocr-knopf[aria-pressed=\"false\"]{border-color:#c62828}'," },
  { name: 'Textschicht auf schiefen Seiten waagerecht (Ecken der Schrift nicht benutzt)', teil: 'G', datei: 'native/native-ocr.js', alt: 'if (window.__wppOcrOhneEcken ||', neu: 'if (true ||' },
  { name: 'Textschicht zu klein (Größe nur aus der Höhe des Kastens)', teil: 'G', datei: 'native/native-ocr.js', alt: 'Math.min(Math.max(lage.breite / b1, lage.hoehe), Math.max(2, lage.hoehe * 2))', neu: 'Math.min(lage.breite / b1, Math.max(2, lage.hoehe))' },
  { name: 'Ecken nicht im Seitentext', teil: 'H', datei: 'native/native-ocr.js', alt: 'if (ek && !window.__texteOhneEcken)', neu: 'if (false)', mehr: [KERN_ECKEN] },
  { name: 'Markieren auf schiefen Seiten mit geraden Kästen (alter Stand)', teil: 'H', datei: 'native/pro-markieren.js', alt: "var e = !window.__markOhneEcken && Array.isArray(s[5])", neu: "var e = false && Array.isArray(s[5])" },
  { name: 'Auswahl ohne Geradelegen: Nachbarzeilen kommen mit', teil: 'H', datei: 'native/pro-markieren.js', alt: 'if (!g) return auswahlGerade(ws, von, bis);', neu: 'if (true) return auswahlGerade(ws, von, bis);' },
  { name: 'QuadPoints bleiben achsenparallel', teil: 'H', datei: 'native/pro-markieren.js', alt: '    if (r.e) { var q = [0, 1, 3, 2]', neu: '    if (false) { var q = [0, 1, 3, 2]' },
  { name: 'Suchtreffer gerade statt auf der Zeile', teil: 'H', datei: 'native/native-dokument.js', alt: "if (!m || !se || m.art === 'feld'", neu: "if (true || !se || m.art === 'feld'", mehr: [KERN_FUND] },
  { name: 'Winkel der Textschicht im PDF nicht gelesen', teil: 'H', datei: 'native/native-dokument.js', alt: 'if (Math.abs(a) > 0.0008 && Math.abs(a) < 0.7) it.push(', neu: 'if (false) it.push(' },
  { name: 'Lampe immer grün', teil: 'B', datei: 'native/native-ocr.js', alt: "var LAMPE = { an: '#3f9b5a', aus: '#c62828' };", neu: "var LAMPE = { an: '#3f9b5a', aus: '#3f9b5a' };" },
];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-ocr-gp-'));
  for (const e of await readdir(WWW)) if (!['native', 'assets', 'index.html'].includes(e)) await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'assets')); for (const e of await readdir(join(WWW, 'assets'))) if (e !== 'app.js') await symlink(join(WWW, 'assets', e), join(ziel, 'assets', e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!['native-ocr.js', 'native-lesekern.js', 'pro-markieren.js', 'native-dokument.js'].includes(e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of ['index.html', 'assets/app.js', 'native/native-ocr.js', 'native/native-lesekern.js', 'native/pro-markieren.js', 'native/native-dokument.js']) {
    let s = await readFile(join(WWW, rel), 'utf8');
    for (const x of [fall, ...(fall.mehr || [])]) if (x.datei === rel) {
      const vorher = s; s = s.replace(x.alt, x.neu);
      if (s === vorher) throw new Error('toter Anker: ' + fall.name);
    }
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}

const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=^' + fall.teil + ' ', join(root, 'tools/native/test-ocr-knopf.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '' }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0;
  const grund = rot ? grundVon(r) : '';
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
