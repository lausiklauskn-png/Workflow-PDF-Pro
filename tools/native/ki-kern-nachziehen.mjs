// KI-Kern für den Copilot ✦ (WPP-B4, Klaus 21.12.2026: „genauso wie in Privatakte und Familienakte“) übernehmen.
//
// Gepinnt und byte-gleich übernommen werden nur die REINEN Rechenkerne (kein Netz, kein DOM):
//   • Familienakte (lausiklauskn-png/Meine-Familienakte): Maske (lib/maske.ts, ki-auftrag.ts, namensmuster.ts), Tor (lib/claude-tor.ts),
//     Rückweg-Prüfung (lib/pseudokern/, dort selbst aus PseudoDoc gepinnt), Firmen-Schutz (lib/sortierkern/ki-sortieren.ts und was es
//     importiert; dort selbst aus dem Datei-Organizer gepinnt), Kosten und Schlüssel-Ablage (lib/claudekern/kosten.ts, schluessel.ts)
//     und SBKIM Modul 25 (public/native/25_pseudonym.js, klassisches Skript, unverändert).
//   • Private Akte (lausiklauskn-png/Private-Akte): die Anbieter-Liste (src/kikern/anbieter.ts, reine Daten).
// NICHT gepinnt (WPP-eigen, wie in der Privaten Akte: „jede App trägt ihren eigenen KI-Kern“): der Lauf und die Werkzeuge
// (native/pro-copilot-lauf.mjs, native/pro-copilot-werkzeuge.mjs). Ihre Ausgangsstände (FA lib/claudekern/lauf.ts, werkzeuge.ts)
// stehen nur mit Prüfsumme unter „vorlagen“ im Pin.
//
// Übersetzung: node:module stripTypeScriptTypes (Art „strip“: nur Typen werden durch Leerraum ersetzt) und danach GENAU EINE
// weitere Änderung: relative Importe „./x.ts“ heißen „./x.mjs“ (Browser laden keine .ts-Dateien). Beides steht im Pin.
//
//   node tools/native/ki-kern-nachziehen.mjs                                  prüfen (Quelle = Pin, Übersetzung = Ergebnis = Pin)
//   node tools/native/ki-kern-nachziehen.mjs --fa ../Meine-Familienakte --fa-commit <sha> --pa ../Private-Akte --pa-commit <sha> --listen <Familienakte im Stand der Listen> --listen-commit <sha>
//                                                                             neu übernehmen und Pin schreiben (nie von Hand ändern)
//   node tools/native/ki-kern-nachziehen.mjs --datei fremdsprache.mjs --aus <Quelldatei> --commit <sha>
//                                                                             nur EINE Datei übernehmen (ihr Commit steht dann bei der Datei im Pin)
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ORDNER = join(root, 'native/ki-kern');
const PIN = join(ORDNER, 'HERKUNFT.json');
// [Quelle, Pfad in der Quelle, Ziel unter native/ki-kern/]
export const DATEIEN = [
  ['fa', 'lib/claudekern/kosten.ts', 'claudekern/kosten.mjs'],
  ['fa', 'lib/claudekern/schluessel.ts', 'claudekern/schluessel.mjs'],
  ['pa', 'src/kikern/anbieter.ts', 'claudekern/anbieter.mjs'],
  ['fa', 'lib/maske.ts', 'maske.mjs'],
  ['fa', 'lib/ki-auftrag.ts', 'ki-auftrag.mjs'],
  ['fa', 'lib/namensmuster.ts', 'namensmuster.mjs'],
  ['fa', 'lib/claude-tor.ts', 'claude-tor.mjs'],
  ['fa', 'lib/pseudokern/rueckweg.ts', 'pseudokern/rueckweg.mjs'],
  ['fa', 'lib/pseudokern/zeichen.ts', 'pseudokern/zeichen.mjs'],
  ['fa', 'lib/sortierkern/ki-sortieren.ts', 'sortierkern/ki-sortieren.mjs'],
  ['fa', 'lib/sortierkern/betraege.ts', 'sortierkern/betraege.mjs'],
  ['fa', 'lib/sortierkern/vorzeichen.ts', 'sortierkern/vorzeichen.mjs'],
  ['fa', 'lib/sortierkern/kategorien.ts', 'sortierkern/kategorien.mjs'],
  ['fa', 'lib/sortierkern/lehrmodell.ts', 'sortierkern/lehrmodell.mjs'],
  ['fa', 'lib/sortierkern/erkennen.ts', 'sortierkern/erkennen.mjs'],
  ['fa', 'lib/sortierkern/typen.ts', 'sortierkern/typen.mjs'],
  ['fa', 'public/native/25_pseudonym.js', '25_pseudonym.js'],
  ['fa', 'lib/fremdsprache.ts', 'fremdsprache.mjs'],
  // Nur `listeMitTrenner` (Listen und Tabellen mit beliebigem Trennzeichen) aus einem neueren Stand der Familienakte. Die ganze neuere Maske passt nicht unter
  // die Hülle: sie kürzt lange Leerstrecken, der Rückweg stimmte nicht mehr Zeichen für Zeichen (28.12.2026, docs/COPILOT.md).
  ['listen', 'lib/maske.ts', 'listen/maske.mjs'],
  ['listen', 'lib/ki-auftrag.ts', 'listen/ki-auftrag.mjs'],
  ['listen', 'lib/namensmuster.ts', 'listen/namensmuster.mjs'],
];
export const VORLAGEN = [['fa', 'lib/claudekern/lauf.ts', 'native/pro-copilot-lauf.mjs'], ['fa', 'lib/claudekern/werkzeuge.ts', 'native/pro-copilot-werkzeuge.mjs']];
export const ZIELE = DATEIEN.map(d => d[2]);
const REPO = { fa: 'lausiklauskn-png/Meine-Familienakte', listen: 'lausiklauskn-png/Meine-Familienakte', pa: 'lausiklauskn-png/Private-Akte' };
const sha = b => createHash('sha256').update(b).digest('hex');
const quellPfad = (q, pfad) => join(ORDNER, 'quelle', q, pfad);

const _warn = process.emitWarning.bind(process);
process.emitWarning = (w, ...r) => { if (/stripTypeScriptTypes|Type Stripping/i.test(String(w && w.message || w))) return; return _warn(w, ...r); };

/** Nur Typen entfernen, dann relative Importe .ts → .mjs. Ein .js (klassisches Skript) bleibt Byte für Byte. */
export function uebersetzen(pfad, quelle) {
  if (!pfad.endsWith('.ts')) return Buffer.from(quelle);
  const text = Buffer.isBuffer(quelle) ? quelle.toString('utf8') : String(quelle);
  const ohneTypen = stripTypeScriptTypes(text, { mode: 'strip' });
  const neu = ohneTypen.replace(/((?:^|\n)\s*(?:import|export)\b[^;]*?\bfrom\s*|(?:^|\n)\s*import\s*)(["'])(\.{1,2}\/[^"']+)\.ts\2/g, (m, vor, q, p) => `${vor}${q}${p}.mjs${q}`);
  if (/from\s*["']\.{1,2}\/[^"']+\.ts["']/.test(neu)) throw new Error('KI-Kern: ein relativer .ts-Import blieb stehen in ' + pfad);
  if (/from\s*["'](?!\.{1,2}\/)[^"']+["']/.test(neu)) throw new Error('KI-Kern: Import eines Pakets (nicht relativ) in ' + pfad);
  return Buffer.from(neu, 'utf8');
}

export async function pruefen() {
  const pin = JSON.parse(await readFile(PIN, 'utf8'));
  const fehler = [];
  for (const [q, pfad, ziel] of DATEIEN) {
    const p = pin.dateien?.[ziel];
    if (!p || p.quelle !== q || p.pfad !== pfad) { fehler.push('nicht gepinnt: ' + ziel); continue; }
    let qb, eb;
    try { qb = await readFile(quellPfad(q, pfad)); } catch { fehler.push('Quelle fehlt: quelle/' + q + '/' + pfad); continue; }
    try { eb = await readFile(join(ORDNER, ziel)); } catch { fehler.push('Ergebnis fehlt: ' + ziel); continue; }
    if (sha(qb) !== p.quelleSha256) fehler.push('Quelle weicht vom Pin ab: quelle/' + q + '/' + pfad);
    if (sha(eb) !== p.ergebnisSha256) fehler.push('Ergebnis weicht vom Pin ab: ' + ziel);
    let neu = null; try { neu = uebersetzen(pfad, qb); } catch (err) { fehler.push(err.message); }
    if (neu && !neu.equals(eb)) fehler.push('Übersetzung der Quelle ≠ Ergebnis: ' + ziel);
  }
  if (fehler.length) throw new Error('KI-Kern: ' + fehler.join('; ') + ' (nur mit tools/native/ki-kern-nachziehen.mjs --fa … --pa … übernehmen)');
  return pin;
}

/** Eine einzelne Datei aus einem anderen Commit ihrer Quelle, die übrigen bleiben, wie sie sind. */
async function eineUebernehmen(ziel, aus, commit) {
  const d = DATEIEN.find(x => x[2] === ziel); if (!d || !/^[0-9a-f]{40}$/.test(commit || '')) throw new Error('--datei <Ziel aus der Liste> --aus <Datei> --commit <ganzer sha> angeben');
  const [q, pfad] = d, pin = JSON.parse(await readFile(PIN, 'utf8')), qb = await readFile(aus), eb = uebersetzen(pfad, qb);
  await mkdir(dirname(quellPfad(q, pfad)), { recursive: true }); await writeFile(quellPfad(q, pfad), qb); await mkdir(dirname(join(ORDNER, ziel)), { recursive: true }); await writeFile(join(ORDNER, ziel), eb);
  pin.dateien[ziel] = { quelle: q, pfad, commit, quelleSha256: sha(qb), ergebnisSha256: sha(eb) }; await writeFile(PIN, JSON.stringify(pin, null, 2) + '\n');
}

async function uebernehmen(quellen, commits) {
  await rm(join(ORDNER), { recursive: true, force: true });
  const pin = {
    regel: 'Nie von Hand ändern. Neu übernehmen nur mit tools/native/ki-kern-nachziehen.mjs; prepare-web bricht bei Abweichung ab.',
    werkzeug: 'node:module stripTypeScriptTypes (mode "strip", nur Typen) – Node ' + process.versions.node + '; danach relative Importe ".ts" → ".mjs"',
    quellen: Object.fromEntries(Object.keys(quellen).map(q => [q, { repo: REPO[q], commit: commits[q] || null }])),
    dateien: {}, vorlagen: {},
  };
  for (const [q, pfad, ziel] of DATEIEN) {
    const qb = await readFile(join(quellen[q], pfad));
    const eb = uebersetzen(pfad, qb);
    await mkdir(dirname(quellPfad(q, pfad)), { recursive: true }); await writeFile(quellPfad(q, pfad), qb);
    await mkdir(dirname(join(ORDNER, ziel)), { recursive: true }); await writeFile(join(ORDNER, ziel), eb);
    pin.dateien[ziel] = { quelle: q, pfad, quelleSha256: sha(qb), ergebnisSha256: sha(eb) };
  }
  for (const [q, pfad, nachgebaut] of VORLAGEN) pin.vorlagen[pfad] = { quelle: q, quelleSha256: sha(await readFile(join(quellen[q], pfad))), nachgebaut };
  await writeFile(PIN, JSON.stringify(pin, null, 2) + '\n');
  return pin;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2), wert = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  try {
    if (wert('--datei')) { await eineUebernehmen(wert('--datei'), wert('--aus'), wert('--commit')); console.log('✓ übernommen: ' + wert('--datei')); }
    if (wert('--fa') || wert('--pa')) {
      if (!wert('--fa') || !wert('--pa') || !wert('--listen')) throw new Error('alle Quellen angeben: --fa … --pa … --listen <Familienakte im Stand der Listen>');
      const p = await uebernehmen({ fa: wert('--fa'), pa: wert('--pa'), listen: wert('--listen') }, { fa: wert('--fa-commit'), pa: wert('--pa-commit'), listen: wert('--listen-commit') });
      console.log('✓ übernommen: ' + Object.keys(p.dateien).length + ' Dateien');
    }
    await pruefen(); console.log('✓ KI-Kern = Pin (Quelle und Übersetzung)');
  } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
}
