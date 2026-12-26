#!/usr/bin/env node
// Gegenprobe „Stapel prüfen“: je Fall wird in einer Wegwerf-Kopie ein Fehler eingebaut; tools/native/test-stapel.mjs muss dann
// rot werden. Je Fall läuft nur die betroffene Probe (STAPEL_NUR), die Kontrolle alle. Braucht WFP_CHROMIUM. NUR_FALL=<Teil des Titels>.
import { grundVon } from './gp-grund.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const S = 'native/native-stapel.css', M = 'native/native-stapel.mjs', T = 'native/native-tresorordner.js';
const faelle = [
  ['Kontrolle (ohne Fehler)', 'A1,A2,B0,B1,B2,B3,B4,B5,B6,B7,D1,D2,D3,D4,D5,E1,E2,C', M, "const FASSUNG = 1;", "const FASSUNG = 1;"],
  ['fremder QR-Code zählt als Trennblatt', 'B1', M, 'trennblatt: qr.gefunden,', 'trennblatt: qr.treffer > 0.3,'],
  ['Trennblatt wird nie erkannt', 'B1', M, 'trennblatt: qr.gefunden,', 'trennblatt: false,'],
  ['kein Vorschlag ohne Trennblatt', 'B3', M, "schnitte: Object.fromEntries([...v.schnitte.entries()]", "schnitte: Object.fromEntries([...v.schnitte.entries()].filter(([, art]) => art === 'sicher')"],
  ['Tipp in den Spalt wirkt nicht', 'B3', M, "if (a.wahl.schnitte[i]) delete a.wahl.schnitte[i]; else a.wahl.schnitte[i] = 'hand';", 'void i;'],
  ['Ablegen ohne Bestätigung möglich', 'B3', M, "if (!briefe.every(b => b.bestaetigt)) throw new Error(L('Nicht alle Briefe bestätigt', 'Not all letters confirmed'));", ''],
  ['Ablegen-Knopf nicht gesperrt', 'B3', M, "data-ablegen${ok === n ? '' : ' disabled'}", 'data-ablegen'],
  ['Korrektur nicht im Text', 'B3', M, 'seiten[i].zeilen[zi] = wortKorrigieren(z, s, l, neu);', 'seiten[i].zeilen[zi] = wortKorrigieren(z, s, l, null);'],
  ['× ändert das Wort', 'B3', M, "f.querySelector('[data-wort-weg]').onclick = () => f.remove();", "f.querySelector('[data-wort-weg]').onclick = () => void setzen(null);"],
  ['lesbare Kopie falsch benannt', 'B3', M, 'const name = nameSaeubern(opt.namen && opt.namen[k] ||', "const name = nameSaeubern('Kopie ' + k ||"],
  ['lesbare Kopie ohne Textschicht', 'B3', M, 'scan: a.angelegt.slice(0, 24) }, z, libKopie())', 'scan: a.angelegt.slice(0, 24) }, [], libKopie())'],
  ['lesbare Kopie auch wenn aus', 'B4', M, '  if (opt.kopie) {', '  if (true) {'],
  ['gleicher Name überschreibt', 'B4', M, 'const n = eindeutigerName(f.name, belegt);', 'const n = f.name;'],
  ['Fortsetzen liest alles neu', 'C', M, 'const bytes = await S1.datei(a.id), vorher = await S1.seiten(a.id);', 'const bytes = await S1.datei(a.id), vorher = [];'],
  ['Abbrechen hält nicht an', 'C', M, 'vorher, abbrechen: () => LAUF.stopp,', 'vorher, abbrechen: () => false,'],
  ['Fortschritt ohne Dateizahl', 'C', M, "Datei ${a.nr || 1} von ${a.dateien || 1}`, `Page", "Datei 1 von 1`, `Page"],
  ['kein Hintergrunddienst', 'C', M, "await ProHintergrund.beginnen({ art: 'stapel'", "await null && ProHintergrund.beginnen({ art: 'stapel'"],
  ['Eingang startet nichts', 'tresorordner', T, "document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen',{detail:{ids}}));", ''],
  ['Scanner startet nichts', 'B5', M, '  knopf(); scannerAnbinden();', '  knopf();'],
  ['Einzelbrief wird gemeldet', 'B5', M, "if (a.automatisch && teile.length < 2 && !Object.keys(a.wahl.weg).length)", 'if (false)'],
  ['Original wird verändert', 'B5', M, "await window.WPPDocAendern(a.docId, x => { x.folderId = o.id;", "await DB().putFile(d.id, new Uint8Array(pdfs[0])); await window.WPPDocAendern(a.docId, x => { x.folderId = o.id;"],
  ['Zurückholen entfernt nichts', 'B3,B5', M, "for (const d of a.teileIds) { await DB().del('docs', d); await DB().del('files', d); }", ''],
  ['Android-Zurück schließt nicht', 'B5', M, "      const p = document.getElementById('wppStapel'); if (p) { p.zu(); return true; }", ''],
  ['Kern-Werkzeug doppelt geladen', 'A1,B0', 'tools/native/prepare-web.mjs', " '<script defer src=\"assets/stapel.js?v=4\"></script>',", ''],
  ['Einstellungen brechen ab (Kern fragt abschnittHtml)', 'B0', 'native/native-lesekern.js', "abschnittHtml: function () { return ''; }, binden: function () {}, ", ''],
  ['Stapel-Brief ohne gemerkten Text (Kern erkennt erneut)', 'B6', M, "      await DB().put('texte', { id: d.id, v: 1, seiten: st });", ''],
  ['Prüfkern liest geputzt (Lesekern lässt ihn nicht aus)', 'B7', 'native/native-lesekern.js', 'auslassen: function () { var j = vomPruefkern();', 'auslassen: function () { var j = false;'],
  ['Pro-Anschluss prüft beim Öffnen zusätzlich', 'B7', M, '  knopf(); scannerAnbinden();', "  knopf(); scannerAnbinden(); { const o = W().oeffneDok; W().oeffneDok = async (id, ...r) => { const x = await o(id, ...r); const d = await WFP.DB.get('docs', id), b = await WFP.DB.getFile(id); if (d && b) WFP.Eingang.pruefen(d.name + '.pdf', b); return x; }; }"],
  ['Verwerfen lässt PDF und Seiten liegen', 'D1', M, "au.delete(id); da.delete(id); se.delete(bereichVon(id)); erg.wert.push(id);", "au.delete(id); erg.wert.push(id);"],
  ['Verwerfen trotz Nein', 'D1', M, "+ bleibt)) return [];", "+ bleibt)) void 0;"],
  ['Verwerfen ohne Rückfrage', 'D1', M, "export async function verwerfen(ids, { fragen = true } = {}) {", "export async function verwerfen(ids, { fragen = false } = {}) {"],
  ['Verwerfen löscht auch das Dokument der Bibliothek', 'D1', M, "  const weg = await S1.verwerfen(l.map(a => a.id));", "  for (const a of l) if (a.docId) await DB().del('files', a.docId);\n  const weg = await S1.verwerfen(l.map(a => a.id));"],
  ['Verworfenes kommt durch ein spätes Merken wieder', 'D1', M, "if (!erg.wert) return;\n    for (const k of ['quelle', 'tresorKopie']) if (da[k] === undefined)", "erg.wert = true;\n    for (const k of ['quelle', 'tresorKopie']) if (!da || da[k] === undefined)"],
  ['Abgelegtes lässt sich verwerfen („Zurückholen“ weg)', 'D2', M, "VERWERFBAR = new Set(['bereit',", "VERWERFBAR = new Set(['abgelegt', 'bereit',"],
  ['Rückfrage verschweigt die letzte Kopie', 'D2', M, "if (!await DB().get('docs', a.docId)) letzte++;", "await DB().get('docs', a.docId);"],
  ['Nicht Lesbares ohne „Verwerfen“', 'D2', M, "wegKnopf(fehler.map(a => a.id)));", "'');"],
  ['Nach dem Ablegen bleibt die PDF liegen', 'D3', M, "da.delete(a.id); se.delete(bereichVon(a.id)); }).then(() => { void stueckeWeg(); void kopieWeg(a.id); }),", "se.delete(bereichVon(a.id)); }).then(() => { void stueckeWeg(); void kopieWeg(a.id); }),"],
  ['Nach dem Ablegen bleiben die Seitentexte liegen', 'D3', M, "da.delete(a.id); se.delete(bereichVon(a.id)); }).then(() => { void stueckeWeg(); void kopieWeg(a.id); }),", "da.delete(a.id); }).then(() => { void stueckeWeg(); void kopieWeg(a.id); }),"],
  ['Abgelegter Auftrag behält gelesenen Text', 'D3', M, "au.put(schlank({ ...a, ablage: alt.ablage || (g && g.ablage), tresorKopie: alt.tresorKopie }, !!g));", "au.put(a);"],
  ['Beim Start wird nicht aufgeräumt', 'D4', M, "const sauber = S1.aufraeumen()", "const sauber = Promise.resolve()"],
  ['Aufräumen nimmt den offenen Stapel mit', 'D4', M, "if (!FERTIG.has(a.stand)) offen.add(a.id); else", "if (!FERTIG.has(a.stand)) void 0; else"],
  ['ⓘ in den Einstellungen verschweigt den lesbaren Suchindex', 'D5', 'native/native-einstellungen.js', "      if (satz) { const p", "      if (false) { const p"],
  ['Dialog „Tresor & Ablage“ verschweigt den lesbaren Suchindex', 'D5', 'native/native-vault.js', "'klartext','notice'])", "'notice'])"],
  ['Ohne Ordner: verschweigt, dass auch die PDFs lesbar liegen', 'D5', 'native/native-vault.js', "const klarText=()=>(active?'':t('ohneAblage')+' ')+t('klartext')", "const klarText=()=>t('klartext')"],
  ['Rückfrage auf Russisch fehlt', 'D5', 'native/native-texte.js', "'Будет удалена рабочая копия: страницы, распознанный текст и ваше разделение.'", "'The working copy is deleted: the pages, the recognised text and your split.'"],
  ['Leiste wird vor dem Lesen gesucht (zwei gleichzeitige Aufrufe → zwei Leisten)', 'E2', M, "  const alle = await S1.alle().catch(() => []);\n  let el = document.getElementById('wppStapelLeiste');", "  let el = document.getElementById('wppStapelLeiste');\n  const alle = await S1.alle().catch(() => []);"],
  ['Knöpfe wieder 44 px hoch', 'E1', S, "min-height: 1.75rem; min-width: 0; padding: .1875rem", "min-height: 44px; min-width: 0; padding: .1875rem"],
  ['Leiste wieder als gelber Kasten', 'E1', S, "padding: .125rem .5rem; background: var(--flaeche, #fff);", "padding: .125rem .5rem; background: #fff7e6;"],
  ['Lange Wörter am Handy (zweite Reihe)', 'E1', S, ".wpp-st-lang { display: none; } .wpp-st-kurz { display: inline; }", ""],
  ['Seite im Scrollband nur daumengroß (Stil des Seitenrasters gewinnt)', 'E1', S, ".wpp-band .wpp-seite-bild { position: relative; display: block; width: 100%;", ".wpp-seite-bild { position: relative; display: block; width: 100%;"],
  ['Erklärung offen statt hinter ⓘ', 'E1', M, "${termine ? info(L('Termine stehen am Dokument (Workflow PDF Pro hat keinen eigenen Kalender).', 'Dates are stored with the document (Workflow PDF Pro has no calendar of its own).')) : ''}", "<p>${L('Termine stehen am Dokument (Workflow PDF Pro hat keinen eigenen Kalender).', 'Dates are stored with the document (Workflow PDF Pro has no calendar of its own).')}</p>"],
  ['Text läuft bei 280 px unter den Knopf', 'E1', S, ".wpp-brief-nr { flex: 1 1 6.5rem;", ".wpp-brief-nr { flex: 1 1 0;"],
  ['Breite Schrift: Knöpfe ragen hinaus statt umzubrechen (Stand 1.0.33 vor der CI)', 'E1', S, "white-space: normal; text-align: center; display: inline-flex; align-items: center; justify-content: center; gap: .375rem; box-sizing: border-box; flex: 0 1 auto; max-width: 100%;", "white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: .375rem; box-sizing: border-box; flex: none;"],
  ['✦ verdeckt das Ende der letzten Zeile', 'E1', S, "{ padding-bottom: 5rem; }", "{ }"],
  ['Russischer Text fehlt', 'E1', 'native/native-texte.js', "'Все верны'", "'All correct'"],
  ['Grund des Kerns bleibt deutsch', 'E1', M, "L(w, GRUND[w] || w.replace", "(w || w.replace"],
  ['Herkunft: ein Byte im Kern geändert', 'A1', 'native/stapel-kern/erkennung.mjs', 'export const TRENNBLATT_SCHWELLE = 0.85;', 'export const TRENNBLATT_SCHWELLE = 0.86;'],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, nurFall, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'stapel-gp-'));
  try {
    for (const teil of ['android/app/src', 'android/app/build.gradle', 'windows/src-tauri/tauri.conf.json', 'native', 'tools', 'upstream', 'docs', 'windows/bridge', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false, grund = '';
    try {
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', '--test-reporter=tap', join(tmp, nurFall === 'tresorordner' ? 'tools/native/test-tresorordner.mjs' : 'tools/native/test-stapel.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 900000, stdio: 'pipe', env: { ...process.env, STAPEL_NUR: nurFall } });
    } catch (e) { rot = true; grund = String(e.stdout || e.stderr || e.message).match(/not ok \d+ - [^\n]*/g)?.slice(-2).map(z => z.slice(0, 70)).join(' | ') || 'Bau rot'; grund += ': ' + grundVon(e); }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}${rot ? ' – ' + grund : ''}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${rot ? ' – ' + grund : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
