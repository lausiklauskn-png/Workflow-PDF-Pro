#!/usr/bin/env node
// Gegenprobe „Im Netz antworten“ bei gesperrter Ablage (WPP-B5, 23.12.2026): je Fall wird die Korrektur in einer Wegwerf-Kopie zurückgenommen,
// tools/native/test-netz.mjs muss dann mit genau der genannten Zeile rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Namens>.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), N = 'native/native-netz.js';
const FAELLE = [
  { name: 'Kontrolle', gruen: true },
  { name: 'Öffentlich ohne Wächter', datei: N, alt: 'match: waechter(mitAusschnitt ? antwortFilter(m, { istEigen: eigen, texte: () => texteLive }) : m, zu) });', neu: 'match: mitAusschnitt ? waechter(antwortFilter(m, { istEigen: eigen, texte: () => texteLive }), zu) : null });', soll: 'Öffentlich, während der Antwort gesperrt' },
  { name: 'Eigenes Netz ohne Wächter', datei: N, alt: 'match: waechter(mitAusschnitt ? antwortFilter(m, { istEigen: eigen, texte: () => texteLive }) : m, zu) });', neu: 'match: mitAusschnitt ? antwortFilter(m, { istEigen: eigen, texte: () => texteLive }) : waechter(m, zu) });', soll: 'Eigenes Netz, während der Antwort gesperrt' },
  { name: 'Nach der Suche nicht mehr geprüft', datei: N, alt: 'return istZu() ? nie() : h; };', neu: 'return h; };', soll: 'während der Antwort gesperrt' },
  { name: 'Riegel von Modul 23 nicht gesetzt', datei: N, alt: 'riegel(r, () => !zu());', neu: '', soll: 'der Riegel von Modul 23' },
  { name: 'Riegel bleibt nach dem Ausschalten', datei: N, alt: 'if (r) riegel(r, null);', neu: '', soll: 'der Riegel ist zurückgenommen' },
  { name: 'Ohne Riegel lässt es sich nicht einschalten', datei: N, alt: 'try { r.configure({ canAnswer }); } catch { /* kennt ihn nicht */ }', neu: 'r.configure({ canAnswer });', soll: 'Modul 23 ohne Riegel' },
  { name: 'Leere Antwort statt keiner', datei: N, alt: 'nie = () => new Promise(() => {});', neu: 'nie = () => [];', soll: 'Leitung (nur die Hülle), gesperrt: NICHTS geht hinaus' },
  { name: 'Leitung: gesperrt nur keine Treffer', datei: N, alt: 'return istZu() ? nie() : h; };', neu: 'return istZu() ? [] : h; };', soll: 'Leitung (nur die Hülle), mitten in der Antwort gesperrt' },
  { name: 'Bestand wird auch gesperrt gelesen', datei: N, alt: 'if (!W.indexedDB || zu()) return', neu: 'if (!W.indexedDB) return', soll: 'auch wer den Bestand direkt liest' },
  { name: 'Gestörte Ablage gilt als offen', datei: N, alt: '(g.blocked || g.fault || g.pausing)', neu: '(g.blocked || g.pausing)', soll: 'Ablage gestört' },
  { name: 'Sperren im Gang gilt als offen', datei: N, alt: '(g.blocked || g.fault || g.pausing)', neu: '(g.blocked || g.fault)', soll: 'Ablage wird gerade gesperrt' },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  const tmp = mkdtempSync(join(tmpdir(), 'wpp-netz-'));
  try {
    for (const p of ['native', 'upstream/workflow-pdf/vendor/sbkim', 'upstream/workflow-pdf/sbkim']) { mkdirSync(join(tmp, dirname(p)), { recursive: true }); cpSync(join(root, p), join(tmp, p), { recursive: true }); }
    if (f.datei) { const t = readFileSync(join(tmp, f.datei), 'utf8'); if (t.split(f.alt).length !== 2) { console.log('TOT   ' + f.name); durch++; continue; } writeFileSync(join(tmp, f.datei), t.replace(f.alt, () => f.neu)); }
    const r = spawnSync(process.execPath, [join(root, 'tools/native/test-netz.mjs')], { env: { ...process.env, WURZEL: tmp }, encoding: 'utf8', timeout: 180000 });
    const rote = [...String(r.stdout).matchAll(/^✗ ROT: (.*)$/gm)].map(m => m[1]);
    if (f.gruen) { const gut = r.status === 0; console.log((gut ? 'GRÜN  ' : 'ROT   ') + f.name + (gut ? '' : ' — ' + (rote[0] || r.stderr).slice(0, 200))); if (!gut) durch++; continue; }
    const da = rote.find(x => x.includes(f.soll)); if (r.status !== 0 && da) { gefangen++; console.log('gefangen ' + f.name + ' — ' + da.slice(0, 140)); } else { durch++; console.log((rote.length ? 'FALSCHER GRUND ' : 'DURCHGERUTSCHT ') + f.name + ' — ' + (rote[0] || '').slice(0, 160)); }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`); process.exit(durch ? 1 : 0);
