#!/usr/bin/env node
// Gegenprobe „Seiten putzen“: je Fall wird der Lesekern oder sein Anschluss in einer Wegwerf-Kopie sabotiert;
// tools/native/test-lesekern.mjs muss dann rot werden. Sabotagen am Lesekern werden in der Kopie neu gepinnt
// (sonst wäre die Probe nur am Pin rot, nicht am Verhalten) – außer im Fall „Pin“. Braucht WFP_CHROMIUM wie die Probe.
// NUR_FALL=<Teil des Titels>.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const K = 'native/lesekern/seite-putzen.js', PL = 'native/lesekern/paddle-leser.js', NA = 'native/native-lesekern.js';
const faelle = [
  ['Kontrolle (ohne Fehler)', K, "'use strict';", "'use strict';"],
  ['Putzen wirkt nicht (Seite geht ungeputzt durch)', K, 'return lesen.apply(null, [r.leinwand].concat(args.slice(1)));', 'return lesen.apply(null, args);'],
  ['Schräglage wird nicht geradegezogen', K, 'winkel: f.gerade ? winkelSchaetzen(gr) : 0', 'winkel: 0'],
  ['Farbmuster bleibt (Grau statt hellster Kanal)', K, 'var gr = grauAus({ data: px, width: w, height: h }, f.farbe);', 'var gr = grauAus({ data: px, width: w, height: h }, false);'],
  ['Papier wird nicht ausgeglichen', K, 'if (f.hintergrund) gr = hintergrund(gr);', ''],
  ['Kästen nicht auf das Original zurückgerechnet', K, 'if (r.gedreht && erg && erg.data) zurueckrechnen(erg.data, r.winkel, quelle.width, quelle.height);', ''],
  ['Seitenaufteilung bleibt PSM 6', K, "psm: '3',            // Seitenaufteilung", "psm: '6',            // Seitenaufteilung"],
  ['Aus-Schalter wirkungslos', K, 'if (opt.an && !opt.an()) return', 'if (false) return'],
  ['Eigene PSM des Aufrufers überschrieben', K, "if (p && Object.prototype.hasOwnProperty.call(p, 'tessedit_pageseg_mode')) eigenePsm = true;", ''],
  ['Gespeichertes Bild wird verändert', K, 'var c = opt.breite ? skalieren(', "quelle.getContext('2d').fillRect(0, 0, 3, 3); var c = opt.breite ? skalieren("],
  ['Geputztes Bild bleibt im Speicher', K, 'freigeben(r.leinwand, quelle); // Seite für Seite', '// Seite für Seite'],
  ['Zwischenbild vor dem Drehen bleibt im Speicher', K, 'var d = drehen(c, -winkel, neu); freigeben(c);', 'var d = drehen(c, -winkel, neu);'],
  ['Rechnung nicht im Worker (Oberfläche hängt)', K, 'var a = arbeiterHolen(opt.arbeiterUrl || eigeneUrl);', 'var a = null;'],
  ['Prüfkern wird mitgeputzt', 'native/native-lesekern.js', 'var j = vomPruefkern();', 'var j = false;'],
  ['Anschluss fehlt in der Seite', 'tools/native/prepare-web.mjs', "['native-texte.js','pro-bedienung.js','pro-hintergrund.js','pro-geraet.js',...lesekernFiles,", "['native-texte.js','pro-bedienung.js','pro-hintergrund.js','pro-geraet.js',"],
  ['PaddleOCR wird nie benutzt', K, "if (!api || typeof api.lesen !== 'function') return null;", 'return null;'],
  ['Kein Ersatz, wenn PaddleOCR scheitert', K, "meldung.leser = 'tesseract'; meldung.ersatz = String((err && err.message) || err); return tess();", 'throw err;'],
  ['Kyrillisch geht an PaddleOCR', K, 'return lateinisch(opt.sprachen) ? api : null;', 'return api;'],
  ['PaddleOCR: Zeilen ohne Vergrößerung (unclip)', PL, 'unclip: 1.6,', 'unclip: 0.1,'],
  ['PaddleOCR: Lesereihenfolge falsch (keine Reihen)', PL, "reihen.sort(function (a, b) { return a.cy - b.cy; });", "reihen.reverse();"],
  ['Windows ohne „Genau“ ab Werk', NA, 'var GENAU_AB_WERK = WINDOWS;', 'var GENAU_AB_WERK = false;'],
  ['„Genau“ ab Werk auch außerhalb von Windows (Android)', NA, 'var GENAU_AB_WERK = WINDOWS;', 'var GENAU_AB_WERK = true;'],
  ['„Genau“ auch ohne mehrere Fäden ab Werk (wenn freigegeben)', NA, "var VORGABE = GENAU_AB_WERK && mehr && (navigator.hardwareConcurrency || 1) >= 2 ? 'genau' : 'schnell';", "var VORGABE = 'genau';"],
  ['Wahl fehlt in den Einstellungen', NA, 'nach.after(kasten.element);', ''],
  ['Lizenzhinweis fehlt', NA, "PaddleOCR-Modelle (Apache-2.0), ONNX Runtime Web (MIT)", "PaddleOCR-Modelle, ONNX Runtime Web"],
  ['Wortebene fehlt (keine Wörter, keine unsicheren)', K, 'if (erg) woerterAus(erg.data, meldung.leser);', ''],
  ['PaddleOCR: Wortlage nicht entlang der Zeile', PL, 'var u0 = -k.L / 2 + w.von * k.L, u1 = -k.L / 2 + w.bis * k.L,', 'var u0 = -k.L / 2, u1 = k.L / 2,'],
  ['PaddleOCR-Worker direkt aus der Datei (Android blockiert ihn)', PL, "      arbeiter = workerStarten(eigeneUrl);", "      arbeiter = new Worker(eigeneUrl);"],
  ['onnxruntime-Fäden aus der .mjs-Datei (Android blockiert sie)', PL, "var pfade = ort.env.wasm.numThreads > 1", "var pfade = false"],
  ['Windows: keine COOP/COEP-Kopfzeilen in der Hülle', 'windows/src-tauri/tauri.conf.json', '"Cross-Origin-Opener-Policy": "same-origin",', '"X-Probe": "aus",'],
  ['Windows: COEP require-corp statt credentialless (fremde Inhalte blockiert)', 'windows/src-tauri/tauri.conf.json', '"Cross-Origin-Embedder-Policy": "credentialless"', '"Cross-Origin-Embedder-Policy": "require-corp"'],
  ['onnxruntime-.mjs immer als Blob (Windows-CSP blockt ihn)', PL, "if (eigene) { innereAlsBlob(t); return basis + DATEIEN.ortOrdner; }", ''],
  ['Windows: Rechenfäden holen ihre Datei selbst (WebView2 liefert sie nicht, „Genau“ hängt)', PL, 'if (String(u) === ziel) u =', 'if (false) u ='],
  ['Fast leere Seite: Papier wird schwarz (Schwarz-Grenze ohne Deckel)', K, 'while (lo < P.schwarzBis && (n2 += hist[lo]) < grenze) lo++;', 'while (lo < 255 && (n2 += hist[lo]) < grenze) lo++;'],
  ['Schrift: Höhe aus dem umschließenden Kasten (alter Befund)', K, "if (art === 'lines' || art === 'words') schriftAn(o);", "if (art === 'lines' || art === 'words') o.schrift = null;"],
  ['Schrift: Winkel nicht zurückgerechnet', K, 'o.schrift.winkel += winkel;', ''],
  ['Schrift: Ecken bleiben auf der geputzten Seite', K, 'o.schrift.ecken = o.schrift.ecken.map(function (e) { return pkt(e[0], e[1]); });', ''],
  ['Schrift fehlt in data.woerter', K, 'zeile: z, schrift: schriftKopie(w.schrift) });', 'zeile: z });'],
  ['data.winkel fehlt', K, 'erg.data.winkel = r.gedreht ? r.winkel : 0;', ''],
  ['bbox geändert (Fassung 3 darf nur ergänzen)', K, 'b.y0 = Math.min(e[0][1], e[1][1], e[2][1], e[3][1]);', 'b.y0 = e[0][1];'],
  ['PaddleOCR: kurze Zeilen mit dem schwankenden Winkel des Zeilenfinders', PL, 'return seite == null ||', 'return true ||'],
  ['PaddleOCR: Schrift achsenparallel statt entlang der Zeile', PL, 'winkel: a * 180 / Math.PI, hoehe: v1 - v0,', 'winkel: 0, hoehe: v1 - v0,'],
  ['Ausfall: „Genau“ versucht es auf jeder Seite wieder', 'native/native-lesekern.js', "if (!P || ausfall) return null;", 'if (!P) return null;'],
  ['Ausfall: „Abbrechen“ wartet auf „Genau“', 'native/native-stapel.mjs', 'window.WFPLesekern?.abbrechen?.();', ''],
  ['Ausfall: Abbrechen zählt als Scheitern', 'native/native-lesekern.js', 'if (h === halt) {', 'if (true) {'],
  ['Ausfall: abgebrochene Seite bleibt grob gelesen', 'native/native-stapel.mjs', 'if (h !== window.WFPLesekern?.abgebrochen?.() &&', 'if (false &&'],
  ['Ausfall: Einstellungen schweigen', 'native/native-lesekern.js', "(ausfall && w === 'genau' ?", '(false ?'],
  ['Pin: Lesekern in der Kopie geändert, nicht neu gepinnt', K, 'kachel: 16,', 'kachel: 24,'],
];
const nur = process.env.NUR_FALL;
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'lesekern-gp-'));
  try {
    for (const teil of ['native', 'tools/native', 'upstream', 'docs', 'package.json', 'windows/src-tauri/tauri.conf.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let rot = false, grund = '';
    try {
      if (datei.startsWith('native/lesekern/') && !titel.startsWith('Pin')) execFileSync('node', [join(tmp, 'tools/native/lesekern-pins.mjs'), '--schreiben'], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      execFileSync('node', ['--test', join(tmp, 'tools/native/test-lesekern.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000, stdio: 'pipe' });
    } catch (e) { rot = true; grund = (String(e.stdout || '') + String(e.stderr || '')).split('\n').find(z => /error:|Error:/.test(z))?.trim().slice(0, 140) || ''; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}${rot ? '  ' + grund : ''}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${rot ? '  ← ' + grund : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
