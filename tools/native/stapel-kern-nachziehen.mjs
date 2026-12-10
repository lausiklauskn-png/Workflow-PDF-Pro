// Stapel-Kern aus der Familienakte (Bausitzung L, lib/stapel-kern/) nach Workflow PDF Pro übernehmen.
// Übernommen werden nur die Dateien OHNE Importe: erkennung.ts (Trennblatt-QR, leere Seite, Briefanfang, Weglassen,
// unsichere Wörter) und lesbar.ts (lesbare Kopie). index.ts hängt an Bausteinen der Akte und ist nur Vorlage
// für native/native-stapel.mjs.
//
// Die .ts-Quellen liegen byte-gleich unter native/stapel-kern/quelle/ und werden mit dem Werkzeug von Node
// (module.stripTypeScriptTypes, Art „strip“: nur Typen werden durch Leerraum ersetzt, nichts umgeschrieben) nach
// native/stapel-kern/*.mjs übersetzt. Pin: native/stapel-kern/HERKUNFT.json (Quell-SHA und Ergebnis-SHA).
//
//   node tools/native/stapel-kern-nachziehen.mjs                 prüfen (Quelle = Pin, Übersetzung = Ergebnis = Pin)
//   node tools/native/stapel-kern-nachziehen.mjs --quelle ../Meine-Familienakte [--commit <sha>] [--zweig <name>]
//                                                                neu übernehmen und Pin schreiben (nie von Hand ändern)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORDNER = join(root, 'native/stapel-kern');
const PIN = join(ORDNER, 'HERKUNFT.json');
export const DATEIEN = ['erkennung.ts', 'lesbar.ts'];
const sha = b => createHash('sha256').update(b).digest('hex');
const ziel = name => name.replace(/\.ts$/, '.mjs');

const _warn = process.emitWarning.bind(process);
process.emitWarning = (w, ...r) => { if (/stripTypeScriptTypes|Type Stripping/i.test(String(w && w.message || w))) return; return _warn(w, ...r); };

/** Nur Typen entfernen. Warnung „ExperimentalWarning“ von Node ist ohne Bedeutung für das Ergebnis. */
export function uebersetzen(quelle) {
  const text = Buffer.isBuffer(quelle) ? quelle.toString('utf8') : String(quelle);
  if (/^\s*import\s/m.test(text)) throw new Error('Stapel-Kern: Datei mit Importen kann nicht übernommen werden');
  return Buffer.from(stripTypeScriptTypes(text, { mode: 'strip' }), 'utf8');
}

export async function pruefen() {
  const pin = JSON.parse(await readFile(PIN, 'utf8'));
  const fehler = [];
  for (const name of DATEIEN) {
    const p = pin.dateien?.[name];
    if (!p) { fehler.push('nicht gepinnt: ' + name); continue; }
    const q = await readFile(join(ORDNER, 'quelle', name));
    if (sha(q) !== p.quelleSha256) fehler.push('Quelle weicht vom Pin ab: quelle/' + name);
    const e = await readFile(join(ORDNER, ziel(name)));
    if (sha(e) !== p.ergebnisSha256) fehler.push('Ergebnis weicht vom Pin ab: ' + ziel(name));
    let neu = null; try { neu = uebersetzen(q); } catch (err) { fehler.push('Quelle nicht übersetzbar: quelle/' + name + ' (' + err.message + ')'); }
    if (neu && !neu.equals(e)) fehler.push('Übersetzung der Quelle ≠ Ergebnis: ' + ziel(name));
  }
  if (fehler.length) throw new Error('Stapel-Kern: ' + fehler.join('; ') + ' (nur mit tools/native/stapel-kern-nachziehen.mjs --quelle … übernehmen)');
  return pin;
}

async function uebernehmen(quelle, commit, zweig) {
  await mkdir(join(ORDNER, 'quelle'), { recursive: true });
  const pin = { quelle: 'lausiklauskn-png/Meine-Familienakte', pfad: 'lib/stapel-kern/', zweig: zweig || null, commit: commit || null,
    werkzeug: 'node:module stripTypeScriptTypes (mode "strip", nur Typen) – Node ' + process.versions.node,
    regel: 'Nie von Hand ändern. Quelle der Regeln ist die Familienakte (Bausitzung L); neu übernehmen nur mit diesem Werkzeug.',
    dateien: {} };
  for (const name of DATEIEN) {
    const q = await readFile(join(quelle, 'lib/stapel-kern', name));
    const e = uebersetzen(q);
    await writeFile(join(ORDNER, 'quelle', name), q);
    await writeFile(join(ORDNER, ziel(name)), e);
    pin.dateien[name] = { quelleSha256: sha(q), ergebnis: ziel(name), ergebnisSha256: sha(e) };
  }
  // index.ts hängt an Bausteinen der Akte: nur als Vorlage für native/native-stapel.mjs, Prüfsumme zur Nachverfolgung
  try { pin.vorlagen = { 'index.ts': { quelleSha256: sha(await readFile(join(quelle, 'lib/stapel-kern/index.ts'))), nachgebaut: 'native/native-stapel.mjs' } }; } catch (_) {}
  await writeFile(PIN, JSON.stringify(pin, null, 2) + '\n');
  return pin;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const a = process.argv.slice(2), wert = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  try {
    if (wert('--quelle')) { const p = await uebernehmen(wert('--quelle'), wert('--commit'), wert('--zweig')); console.log('✓ übernommen', JSON.stringify(p.dateien)); }
    await pruefen(); console.log('✓ Stapel-Kern = Pin (Quelle und Übersetzung)');
  } catch (e) { console.error('✗ ' + e.message); process.exit(1); }
}
