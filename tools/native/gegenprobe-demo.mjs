// Gegenprobe zu tools/native/test-demo.mjs: jede Sabotage muss die Probe ROT machen (Kontrolle: unverändert grün).
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur die geänderten Dateien echt) und fährt den zuständigen Teil.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www');
const D = 'native/native-demo.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'B', datei: null, gruen: true },
  { name: 'Kontrolle D (ruhig befüllen): unverändert grün', teil: 'D', datei: null, gruen: true },
  { name: 'gemeinsamer DB-Name (keine Umlenkung)', teil: 'B', datei: D, alt: "DATENBANKEN.includes(String(name)) ? PREFIX + name : name", neu: "DATENBANKEN.includes(String(name)) ? name : name" },
  // Ein gewöhnliches Skript am Ende des <body> liefe noch vor allen defer-Skripten des Kerns – der echte Fehler ist „defer nach app.js“.
  { name: 'Demo-Schalter erst nach dem Kern (defer hinter app.js)', teil: 'B', datei: 'index.html', alt: /<script src="(native\/native-demo\.js[^"]*)"><\/script>\n([\s\S]*?)(<script defer src="assets\/app\.js\?v=\d+"><\/script>)/, neu: '$2$3\n<script defer src="$1"></script>' },
  { name: 'Stapel-Zwischenspeicher nicht getrennt', teil: 'B', datei: D, alt: "'WorkflohPDF1', 'WorkflohPDFStapel1'", neu: "'WorkflohPDFStapel1'" },
  { name: 'Neuladen verliert die Ebene', teil: 'B', datei: D, alt: "aktiv = localStorage.getItem(SCHALTER) === '1';", neu: "aktiv = localStorage.getItem(SCHALTER) === '1'; localStorage.removeItem(SCHALTER);" },
  { name: 'Zurücksetzen löscht den Demo-Bestand nicht', teil: 'B', datei: D, alt: 'if (zuruecksetzen) {', neu: 'if (false) {' },
  { name: 'Daten-Schlüssel nicht getrennt', teil: 'B', datei: D, alt: "'wpp_sr_weiter_v1', BESTAND];", neu: "'wpp_sr_weiter_v1'];" },
  { name: 'Demo-Dokumente werden nicht eingespielt', teil: 'B', datei: D, alt: 'void einspielen(); ', neu: '' },
  { name: 'Eingang in der Demo angeschlossen', teil: 'B', datei: 'native/native-incoming.js', alt: 'if (window.WFPDemo?.aktiv) return;', neu: '' },
  { name: 'Netz-Antworten in der Demo angeschlossen', teil: 'B', datei: 'native/native-netz.js', alt: 'if (window.WFPDemo?.aktiv) return;', neu: '' },
  { name: 'Kern-Meldungen beim Befüllen sichtbar (4× eingelesen)', teil: 'D', datei: D, alt: "document.documentElement.classList.add('wpp-demo-fuellt');", neu: '' },
  { name: 'Kern-Meldung blitzt auf (Übergang bleibt an)', teil: 'D', datei: D, alt: 'visibility:hidden!important;transition:none!important', neu: 'visibility:hidden!important' },
  { name: 'kein Hinweis „Demo bereit“', teil: 'D', datei: D, alt: "try { window.__wfpdf?.dlg?.toast?.(t('bereit')", neu: "try { void (t('bereit')" },
  { name: 'Meldungen bleiben nach dem Befüllen unterdrückt', teil: 'D', datei: D, alt: "document.documentElement.classList.remove('wpp-demo-fuellt');", neu: '' },
  { name: 'kein DEMO im Kopf', teil: 'C', datei: D, alt: 'if (ort && (chip.parentElement !== ort || ort.lastElementChild !== chip)) ort.append(chip);', neu: '' },
  { name: 'DEMO nur am alten Kopf (nicht neben der Version)', teil: 'C', datei: D, alt: "document.getElementById('wppMarkeZeile') || ", neu: '' },
  { name: 'Ablage/Tresor in der Demo angeschlossen', teil: 'B', datei: 'native/native-vault.js', alt: 'if (window.WFPDemo?.aktiv) return;', neu: '' },
  { name: 'Scan-Direktstart in der Demo abgeholt', teil: 'B', datei: 'native/native-scan-direkt.js', alt: 'if (window.WFPDemo?.aktiv) return;', neu: '' },
  { name: 'Umschalten trotz laufender Hintergrundaufgabe', teil: 'B', datei: D, alt: 'if (beschaeftigt().length) { sperreMelden(); return false; }\n    gesperrt = false;', neu: 'gesperrt = false;' },
  { name: 'keine Kachel „Demo“ im Feld', teil: 'B', datei: 'native/native-bibliothek.js', alt: "'install', 'demo', 'einst'];", neu: "'install', 'einst'];" },
  { name: 'Tresor-Kachel in der Demo angeboten', teil: 'B', datei: 'native/native-bibliothek.js', alt: "WorkflowVault && !window.WFPDemo?.aktiv },", neu: 'WorkflowVault },' },
  { name: 'kein roter Rahmen', teil: 'C', datei: D, alt: 'html.wpp-demo header.kopf{box-shadow:inset 0 0 0 3px #c62828}', neu: '' },
  { name: 'Sicherung in der Demo angeboten', teil: 'C', datei: D, alt: 'html.wpp-demo #stSicherung,', neu: '' },
  // Der neue Kopf (#118) blendet die alte Netzleiste ganz aus; Mycel gibt es dort nur als Kachel.
  { name: 'Mycel-Kachel in der Demo angeboten', teil: 'B', datei: 'native/native-bibliothek.js', alt: 'da: () => !window.WFPDemo?.aktiv && !!(window.SbkimRendezvousUI?.show ||', neu: 'da: () => !!(window.SbkimRendezvousUI?.show ||' }
];
const ECHT = ['index.html', D, 'native/native-incoming.js', 'native/native-netz.js', 'native/native-vault.js', 'native/native-scan-direkt.js', 'native/native-bibliothek.js'];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-demo-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!ECHT.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of ECHT) {
    let s = await readFile(join(WWW, rel), 'utf8');
    if (fall.datei === rel) { const vorher = s; s = s.replace(fall.alt, fall.neu); if (s === vorher) throw new Error('toter Anker: ' + fall.name); }
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}

const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-name-pattern=^' + fall.teil + ' ', join(root, 'tools/native/test-demo.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '' }, encoding: 'utf8', timeout: 300000 });
  const rot = r.status !== 0;
  const grund = rot ? grundVon(r) : '';
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht (oder Kontrolle rot) · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
