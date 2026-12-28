// Gegenprobe zu tools/native/test-dokument-neu.mjs: jede Sabotage muss die Probe rot machen (Klaus' Regel 4: neue Tests mit Gegenprobe belegen).
// Sabotagen über Gegenprobe-Schalter (window.__dokAlt in native/native-dokument.js, window.__mark… in native/pro-markieren.js) und ein Bündel
// ohne die Dokumentansicht. Ausgabe je Fall „gefangen“ oder „DURCHGERUTSCHT“; Rückgabe ≠ 0, wenn eine Sabotage durchrutscht oder die Kontrolle rot ist.
// NUR_FALL=<Teil des Namens> fährt nur passende Fälle.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { cp, rm, readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const probe = join(root, 'tools/native/test-dokument-neu.mjs');
const FAELLE = [
  ['Werkzeug wird beim Öffnen verspätet zurückgesetzt', 'ZZ', { wechselSpaet: true }],
  ['Treffer als „1 / 36“ statt „1 von 36“', 'B', { trefferAlt: true }],
  ['Zoom endet bei 50 %', 'B', { zoomMin05: true }],
  ['Seitensprung landet daneben', 'B', { springenFalsch: true }],
  ['keine Seitenbilder', 'B', { ohneMinis: true }],
  ['alte Knopfreihe des Kerns sichtbar', 'B', { kernLeiste: true }],
  ['Symbole Speichern/PDF tun nichts', 'B', { symboleTot: true }],
  ['Fortschritt der Texterkennung als eigene Zeile', 'P', { ocrZeile: true }],
  ['Spreizen wirkt nicht', 'B', { ohneSpreizen: true }],
  ['Leiste merkt ihre Stelle nicht', 'C', { nichtMerken: true }],
  ['Leiste liegt über dem Text', 'C', { ueberdeckt: true }],
  ['unten anheften fehlt', 'C', { ohneUnten: true }],
  ['heftet immer rechts an', 'C', { immerRechts: true }],
  ['Leiste fehlt', 'C', { leisteWeg: true }],
  ['Markierung ohne Erscheinungsbild', 'D', { __markOhneAp: true }],
  ['Markieren verändert den Seiteninhalt', 'D', { __markInhalt: true }],
  ['Radieren entfernt nichts', 'D', { __markRadierenTot: true }],
  ['Rückgängig setzt nichts zurück', 'D', { __markRueckTot: true }],
  ['Felder drehen nicht mit der Seite', 'E', { felderNichtDrehen: true }],
  ['Weiterleiten tut nichts', 'F', { weiterleitenTot: true }],
  ['Drucken tut nichts', 'F', { druckenTot: true }],
  ['Leiste überdeckt am Handy den Text', 'G', { ueberdeckt: true }],
  ['„Feld setzen“-Zeile steht immer da', 'F', { feldZeileImmer: true }],
  ['Zustand als eigene Zeile am Handy', 'G', { zustandZeile: true }],
  ['Datei ersetzen löscht den Seitentext zwischendurch (alter Weg)', 'H', { __dateiAltLoeschen: true }],
  ['Seiten lassen sich nicht ziehen', 'I', { ohneZiehen: true }],
  ['Rückgängig nach dem Ziehen tut nichts', 'I', { rueckOrdnenTot: true }],
  ['Stufe „breit“ ohne Beschreibungen', 'J', { ohneBreit: true }],
  ['Container nimmt nichts an', 'K', { zfAblegenTot: true }],
  ['Entfernen im Container tut nichts', 'K', { zfEntfernenTot: true }],
  ['Zusammenführen ohne Seitentext der Quellen', 'K', { zfOhneText: true }],
  ['Container liegt über dem Dokument', 'K', { zfUeberdeckt: true }],
  ['Leiste liegt am Handy über dem Container', 'L', { leisteUeberContainer: true }],
  ['Höhe der Leiste wird nicht gemerkt', 'L', { hoeheNichtMerken: true }],
  ['Aufklappen vergisst die Stufe', 'L', { aufklappenSchmal: true }],
  ['Gruppe „Markieren“ schaltet das Markieren nicht ein', 'D', { markierenAus: true }],
  ['Markierung lässt sich nicht ändern (Farbe/Notiz)', 'M', { __markAendernTot: true }],
  ['Text kopieren kopiert nichts', 'M', { __markKopierenTot: true }],
  ['Filter blendet auf der Seite nichts aus', 'M', { __markFilterAus: true }],
  ['Notiz liegt über dem Text statt am Rand', 'M', { __markNotizMitte: true }],
  ['Handy: Seitenfeld bleibt fest im Kopf statt Pille', 'G', { seiteImmer: true }],
  ['Handy: Seiten-Pille verschwindet nicht', 'G', { pilleBleibt: true }],
  ['Handy: unten anheften nicht möglich', 'N', { ohneUntenSchmal: true }],
  ['unten: nicht über der Systemleiste (safe-area)', 'N', { ohneSafeArea: true }],
  ['Handy unten: Leiste liegt im Container', 'N', { untenUnterContainer: true }],
  ['unten anheften fehlt (Tablet)', 'N', { ohneUnten: true }],
  ['Kachel „Zusammenführen“ tut nichts', 'O', { kachelTot: true }],
  ['keine Ablage beim Ziehen von Karten', 'O', { ablageWeg: true }],
  ['Ausfüllbar ohne Unterschriftsfeld', 'P', { ohneSig: true }],
  ['Feld und Widget getrennt (pdf.js-Wert am falschen Ort)', 'P', { getrennt: true }],
  ['Weitergeben ohne Herkunft', 'P', { ohneHerkunft: true }],
  ['„Ausfüllbar“ gibt doch fest weiter', 'P', { ausfuellbarFest: true }],
  ['„Text durchsuchbar“ abwählbar ohne eigene Textschicht', 'P', { textImmerFrei: true }],
  ['Fassung vor der Textschicht nicht aufgehoben', 'P', { __vorOcrNicht: true }],
  ['Änderung nach der Texterkennung nicht erkannt', 'P', { __vorOcrImmer: true }],
  ['keine Unicode-Schrift beim Weitergeben', 'R', { ohneSchrift: true }],
  ['arabische Punkte neben dem Buchstaben (ccmp)', 'R', { mitCcmp: true }],
  ['Umkehren: Knopf fehlt', 'WF', { ohneUmkehren: true }],
  ['Umkehren: Rückgängig tut nichts', 'WF', { rueckOrdnenTot: true }],
  ['Abnahme: Rückgängig prüft Dokument und Stand nicht', 'S', { rueckOhneStand: true }],
  ['Abnahme: Hinweis „Rückgängig“ überlebt das Zurück', 'S', { hinweisBleibt: true }],
  ['Abnahme: Seitenraster überlebt den Dokumentwechsel', 'S', { rasterBleibt: true }],
  ['Abnahme: seitenAnwenden ohne passende Kennung', 'S', { ohneKennung: true }],
  ['Abnahme: Browser rollt beim Ziehen mit dem Finger', 'T', { __ziehenOhneHalt: true }],
  ['Abnahme: schmaler Kopf erst ab 600 px (Skript)', 'U', { kopfNur600: true }],
  ['Abnahme: kein Rückgängig nach „Fertig“', 'W', { ohneRueckFertig: true }],
  ['Abnahme: Ablegen setzt die Bytes ins gerade offene Dokument', 'ZA', { ablegenOhnePruefung: true }],
  ['Abnahme: „Seite anhängen“ auf dem Weg des Kerns', 'ZC', { anhaengenKern: true }],
  ['1.0.34: alter Prüfbefund gilt nach dem Anhängen weiter', 'ZC', { befundBleibt: true }],
  ['Abnahme: zwei Schreiber zugleich', 'ZA', { __dateiOhneFolge: true }],
  ['Abnahme: Vermerk der Textschicht bleibt auf alten Seitennummern', 'ZA', { ocrVermerkBleibt: true }],
  ['Abnahme: beim Ziehen rollt am Rand nichts', 'ZB', { __ziehenOhneRollen: true }],
  ['Abnahme: Werkzeuge „Markieren“ auf dem Dokument', 'X', { unterVerdeckt: true }],
  ['Abnahme 2: Unterleiste überlebt den Dokumentwechsel', 'ZG', { unterleisteBleibt: true }],
  ['„KI ✦“ tut nichts', 'WA', { kiTot: true }],
  ['Leeres Unterschriftsfeld nur beim Weitergeben', 'WB', { sigNurTeilen: true }],
  ['Ordner ausgeben ohne leeres Unterschriftsfeld', 'WE', { sigNurTeilen: true }],
  ['Teilen im Kopf nimmt still „Fest“', 'WC', { kopfOhneFrage: true }],
  ['Teilen in der Bibliothek ist immer fest', 'WD', { bibOhneFrage: true }],
  ['Getipptes erst nach 2 s gesichert', 'ZIa', { __speichernSpaet: true }],
  ['Weitertippen ohne Brücke: Zeichen gehen verloren', 'ZI', { __ohneBruecke: true, __ohneWache: true, __ohneKern: true }],
  ['Name im Kopf beim Neuöffnen nicht nachgetragen', 'ZJ', { __nichtNachtragen: true, __kernTraegtNicht: true }],
  ['Rückgängig überschreibt den ersten getippten Buchstaben', 'ZI', { rueckOhneGetipptes: true }],
  ['Weitertippen: Zeichnen ohne Wache nimmt den Cursor (Zoom 40 %)', 'ZJ', { __ohneWache: true, __ohneKern: true }],
  ['Neuzeichnen nach dem Strich nimmt den Cursor', 'ZH', { zeichnenOhneCursor: true, __ohneWache: true, __ohneKern: true }],
  ['Abnahme: Hinweis liegt auf der Unterleiste', 'X', { hinweisAufLeiste: true }],
  ['Abnahme: „Markieren“ dauernd gelb unterlegt', 'Z', { immerGelb: true }],
  ['Abnahme: unten ohne breite Stufe', 'Z', { untenOhneBreit: true }]
];
function lauf(env) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', probe], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 900000 });
  return { ok: r.status === 0, rot: (r.stdout || '').split('\n').filter(z => /^not ok/.test(z)).map(z => z.replace(/^not ok \d+ - /, '').slice(0, 90) + ': ' + grundVon(r)) };
}
const nur = process.env.NUR_FALL;
let durch = 0, gefangen = 0;
if (!nur) {
  const k = lauf({});
  console.log((k.ok ? 'Kontrolle grün' : 'KONTROLLE ROT: ' + k.rot.join(' | ')));
  if (!k.ok) process.exit(1);
}
for (const [name, teil, alt] of FAELLE) {
  if (nur && !name.includes(nur)) continue;
  const r = lauf({ NUR_TEIL: teil, DOK_ALT: JSON.stringify(alt) });
  if (r.ok) { durch++; console.log('DURCHGERUTSCHT: ' + name); } else { gefangen++; console.log('gefangen: ' + name + ' → ' + r.rot.join(' | ')); }
}
// Bündel ohne die Dokumentansicht (Skript-Anker weg)
if (!nur || 'Bündel ohne Dokumentansicht'.includes(nur)) {
  const tmp = await mkdtemp(join(tmpdir(), 'wpp-dok-')), www = join(tmp, 'www');
  await cp(join(root, 'www'), www, { recursive: true });
  const html = await readFile(join(www, 'index.html'), 'utf8');
  await writeFile(join(www, 'index.html'), html.replace(/<script defer src="native\/native-dokument\.js\?v=[0-9a-f]+"><\/script>\n?/, ''));
  const r = lauf({ NUR_TEIL: 'A', WWW: www });
  await rm(tmp, { recursive: true, force: true });
  if (r.ok) { durch++; console.log('DURCHGERUTSCHT: Bündel ohne Dokumentansicht'); } else { gefangen++; console.log('gefangen: Bündel ohne Dokumentansicht → ' + r.rot.join(' | ')); }
}
// Demo trennt den Container nicht (Schlüssel aus der Liste der Demo genommen)
if (!nur || 'Demo trennt den Container nicht'.includes(nur)) {
  const tmp = await mkdtemp(join(tmpdir(), 'wpp-dok-')), www = join(tmp, 'www');
  await cp(join(root, 'www'), www, { recursive: true });
  const datei = join(www, 'native', 'native-demo.js'), alt = await readFile(datei, 'utf8'), neu = alt.replace("SCHLUESSEL.push('wpp_zusammen_v1');", '');
  if (neu === alt) throw new Error('Gegenprobe: Anker wpp_zusammen_v1 in native-demo.js fehlt');
  await writeFile(datei, neu);
  const r = lauf({ NUR_TEIL: 'Q', WWW: www });
  await rm(tmp, { recursive: true, force: true });
  if (r.ok) { durch++; console.log('DURCHGERUTSCHT: Demo trennt den Container nicht'); } else { gefangen++; console.log('gefangen: Demo trennt den Container nicht → ' + r.rot.join(' | ')); }
}
// Fälle im Stil: Zeile im gebauten Bündel ändern (Abnahme 21.12.2026)
for (const [name, teil, datei, von, nach] of [
  ['Abnahme: Seitenraster rollt nicht (touch-action none)', 'T', 'native-dokument.css', /(\.wpp-raster \.wpp-seite-karte \{[^}]*)touch-action: pan-y/, '$1touch-action: none'],
  ['Abnahme: Zusammenführen-Liste rollt nicht (touch-action none)', 'T', 'pro-zusammen.css', /(\.zf-liste li \{[^}]*)touch-action: pan-y/, '$1touch-action: none'],
  ['Abnahme: schmaler Kopf erst ab 600 px (Stil)', 'U', 'native-dokument.css', /@media \(max-width: 900px\)/g, '@media (max-width: 600px)'],
  ['Abnahme: langer Name schiebt „＋ ganz“ hinaus', 'V', 'pro-zusammen.css', 'grid-template-columns: minmax(0, 1fr); ', ''],
  ['Abnahme 2: Marken im Modus „Ausfüllen“ nicht antippbar', 'ZE', 'pro-markieren.css', '.seite.platzieren .pm-marke { pointer-events: none !important; }', '.seite.platzieren .pm-marke, #seiten.ausfuellen .pm-marke { pointer-events: none !important; }'],
  ['Abnahme 2: Marke nimmt dem Feld den Tipp weg', 'ZE', 'pro-markieren.css', '#seiten.ausfuellen .feld { z-index: 8; }', '#seiten.ausfuellen .feld { z-index: 1; }'],
  ['Abnahme 2: Hinweis hinter der Druckvorschau', 'ZF', 'native.css', 'body:has(.native-pdf-view) .toast { z-index: 10001; }', ''],
  ['Abnahme 2: Name im Kopf nur eine Schriftzeile hoch', 'ZG', 'native-dokument.css', 'box-sizing: border-box; height: 1.5rem; margin: -.1875rem 0;', ''],
  ['Abnahme: Dokument endet nicht über der Unterleiste', 'X', 'native-dokument.css', ' + var(--wpp-unter-u, 0px)', ''],
  ['Abnahme: × des Containers abgeschnitten', 'X', 'pro-zusammen.css', /#wppZusammen \.zf-kopf b \{[^}]*\}/, ''],
  ['Abnahme: Werkzeugleiste auf dem Seitenraster', 'Y', 'native-dokument.css', 'padding: 0 var(--wpp-pl-r, 0px) var(--wpp-pl-u, 0px) var(--wpp-raster-l, 0px);', ''],
  ['Abnahme: eingeklappte Lasche 18 px', 'Z', 'native-dokument.css', /\.wpp-leiste-klapp \{ width: 1\.5rem; height: 4\.75rem/, '.wpp-leiste-klapp { width: 1.125rem; height: 4.75rem'],
  ['Abnahme: Zustandspunkt 22 px hoch', 'Z', 'native-dokument.css', 'gap: 2px; height: 1.5rem;', 'gap: 2px; height: 1.375rem;'],
  ['Abnahme: „Bibliothek“ im Pfad 16 px hoch', 'Z', 'native-dokument.css', 'min-height: 1.5rem; border: 0;', 'border: 0;'],
  ['Abnahme: Seitenbild im Container 20 px', 'Z', 'pro-zusammen.css', '.zf-bild { width: 1.5rem; height: 2rem;', '.zf-bild { width: 1.25rem; height: 1.75rem;'],
  ['Umkehren: dreht nichts um', 'WF', 'native-dokument.js', 'plan.reverse(); malen();', 'malen();'],
  ['Umkehren: Felder bleiben an der Stelle statt an der Seite', 'WF', 'native-dokument.js', 'Object.assign(f, { page: neuVon[f.page], x: r.x', 'Object.assign(f, { page: f.page, x: r.x'],
  ['Umkehren: Seitentext bleibt stehen', 'WF', 'native-dokument.js', 'if (rec && Array.isArray(rec.seiten)) rec.seiten = plan.map(', 'if (rec && Array.isArray(rec.seiten)) plan.map('],
  ['Umkehren: Markierungen und Notizen bleiben an der Stelle', 'WF', 'native-dokument.js', 'for (var k = doc.getPageCount() - 1; k >= 0; k--) doc.removePage(k);', "var AN = L.PDFName.of('Annots'), am = eigene.map(function (p) { return p.node.get(AN); }); kopien.forEach(function (p, k) { if (am[k]) p.node.set(AN, am[k]); else p.node.delete(AN); }); for (var k = doc.getPageCount() - 1; k >= 0; k--) doc.removePage(k);"],
  ['Umkehren: auf Russisch deutsch', 'WF', 'native-texte.js', "'Обратный порядок'", "'Reihenfolge umkehren'"]
]) {
  if (nur && !name.includes(nur)) continue;
  const tmp = await mkdtemp(join(tmpdir(), 'wpp-dok-')), www = join(tmp, 'www');
  await cp(join(root, 'www'), www, { recursive: true });
  const d = join(www, 'native', datei), alt = await readFile(d, 'utf8'), neu = alt.replace(von, nach);
  if (neu === alt) throw new Error('Gegenprobe: toter Anker – ' + name);
  await writeFile(d, neu);
  const r = lauf({ NUR_TEIL: teil, WWW: www });
  await rm(tmp, { recursive: true, force: true });
  if (r.ok) { durch++; console.log('DURCHGERUTSCHT: ' + name); } else { gefangen++; console.log('gefangen: ' + name + ' → ' + r.rot.join(' | ')); }
}
// Sicherung ohne die Fassung vor der Textschicht (test-sicherung-vorocr.mjs)
if (!nur || 'Sicherung ohne Fassung vor der Textschicht'.includes(nur)) {
  const probeS = join(root, 'tools/native/test-sicherung-vorocr.mjs');
  const k = spawnSync(process.execPath, ['--test', '--test-reporter=tap', probeS], { env: process.env, encoding: 'utf8', timeout: 900000 });
  if (k.status !== 0) { console.log('KONTROLLE ROT: test-sicherung-vorocr: ' + grundVon(k)); process.exit(1); }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', probeS], { env: { ...process.env, SICHERUNG_ALT: '1' }, encoding: 'utf8', timeout: 900000 });
  if (r.status === 0) { durch++; console.log('DURCHGERUTSCHT: Sicherung ohne Fassung vor der Textschicht'); } else { gefangen++; console.log('gefangen: Sicherung ohne Fassung vor der Textschicht → ' + grundVon(r)); }
}
console.log(gefangen + ' gefangen · ' + durch + ' durchgerutscht');
process.exit(durch ? 1 : 0);
