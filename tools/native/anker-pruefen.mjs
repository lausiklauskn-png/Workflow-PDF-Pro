#!/usr/bin/env node
// Prüft in wenigen Sekunden, ob die Anker aller Gegenproben (tools/native/gegenprobe-*.mjs) noch im Code stehen.
// Ein „toter Anker“ (die Stelle, die eine Sabotage ersetzen soll, gibt es nicht mehr) lässt eine Gegenprobe in der CI rot
// werden, ohne dass etwas geprüft wurde – das passierte nach Umbauten, wenn nur die neuen Fälle lokal liefen.
// Vor jedem Push: node tools/native/anker-pruefen.mjs   (Exit 1 bei einem toten Anker; --liste zeigt alle gefundenen Anker)
//
// Weg: die Fall-Liste jeder Gegenprobe (const FAELLE/faelle/cases = [ … ]) wird mit den einfachen Text-Konstanten davor
// ausgewertet. Anker = „alt“ bzw. das erste Element von „ersetze“-Paaren (Objekt-Form) oder der Text nach der Datei
// (Listen-Form [Name, Datei, Anker, Ersatz, …]). Ein Anker gilt als lebendig, wenn er in der genannten Datei steht (Quelle
// oder gebautes Bündel www/) – oder, wenn die Datei sich nicht auflösen lässt, in irgendeiner Datei der App.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const liste = process.argv.includes('--liste');
const ORTE = ['native', 'www', 'upstream', 'android/app/src', 'windows', 'tools/native', 'index.html'];
const ENDUNGEN = /\.(js|mjs|css|html|java|rs|json|kt|xml)$/;

// alle Textdateien der App einmal lesen (für den Rückfall „irgendwo“)
const alle = new Map();
function sammeln(p) {
  const voll = join(root, p); if (!existsSync(voll)) return;
  const st = statSync(voll);
  if (st.isFile()) { if (ENDUNGEN.test(p) && st.size < 8e6 && !/gegenprobe-/.test(p)) alle.set(p, readFileSync(voll, 'utf8')); return; }
  for (const e of readdirSync(voll)) { if (e === 'node_modules' || e === 'build' || e === '.gradle' || e === 'target' || e.startsWith('.')) continue; sammeln(join(p, e)); }
}
for (const o of ORTE) sammeln(o);

function datei(name) {
  if (typeof name !== 'string' || !ENDUNGEN.test(name)) return null;
  for (const k of [name, join('www', name), join('native', name), join('www/native', name), join('tools/native', name)]) if (alle.has(k)) return [k, alle.get(k)];
  const b = basename(name); const treffer = [...alle.entries()].filter(([k]) => basename(k) === b);
  return treffer.length ? ['*' + b, treffer.map(([, t]) => t).join('\n')] : null;
}
const steht = (anker, text) => anker instanceof RegExp ? new RegExp(anker.source, anker.flags.replace('g', '')).test(text) : text.includes(anker);
const irgendwo = anker => [...alle.values()].some(t => steht(anker, t));

// einfache Konstanten vor der Liste (const A = '…', B = "…"; auch Vorlagen ohne ${})
function konstanten(quelle, bis) {
  const k = {}; const kopf = quelle.slice(0, bis);
  for (const d of kopf.matchAll(/(?:^|[\s,(])([A-Za-z_$][\w$]*)\s*=\s*('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`[^`$]*`)/g)) {
    try { k[d[1]] = (0, eval)(d[2]); } catch { /* nicht einfach */ }
  }
  return k;
}
function listeAuswerten(quelle) {
  const m = /(?:^|\n)\s*const\s+(FAELLE|faelle|cases)\s*=\s*\[/.exec(quelle); if (!m) return null;
  const start = m.index + m[0].length - 1; const ende = quelle.indexOf('\n];', start); if (ende < 0) return null;
  const k = konstanten(quelle, m.index);
  const scope = new Proxy(k, { has: (z, n) => !(n in globalThis) || n in z, get: (z, n) => n in z ? z[n] : (n === Symbol.unscopables ? undefined : String(n)) });
  // eslint-disable-next-line no-new-func
  return Function('scope', 'with (scope) { return ' + quelle.slice(start, ende + 2) + '; }')(scope);
}
function anker(fall) {
  const out = [];
  if (Array.isArray(fall)) {
    const i = fall.findIndex(x => typeof x === 'string' && ENDUNGEN.test(x));
    if (i >= 0 && i + 1 < fall.length && (typeof fall[i + 1] === 'string' || fall[i + 1] instanceof RegExp)) out.push([fall[i], fall[i + 1]]);
    return out;
  }
  if (!fall || typeof fall !== 'object' || fall.gruen || fall.kontrolle) return out;
  if (fall.ersetze) for (const e of fall.ersetze) { if (e.length === 3) out.push([e[0], e[1]]); else out.push([fall.datei, e[0]]); }
  else if (typeof fall.alt === 'string' || fall.alt instanceof RegExp) out.push([fall.datei, fall.alt]);
  // Form { datei, alt, neu, auch: [[alt, neu], …] } oder auch: [[datei, alt, neu], …]: blieb bis 25.12.2026 ungeprüft
  if (typeof fall.alt === 'string') for (const e of fall.auch || []) out.push(e.length === 3 ? [e[0], e[1]] : [fall.datei, e[0]]);
  // Form { datei, von, zu, auch: [[von, zu], …] } (gegenprobe-markieren-abnahme): blieb bis 22.12.2026 ungeprüft
  if (typeof fall.alt === 'string') for (const e of fall.dazu || []) out.push([e.datei, e.alt]);
  if (typeof fall.von === 'string') for (const v of [fall.von, ...(fall.auch || []).map(e => e[0])]) out.push([fall.datei, v]);
  return out;
}

let tot = 0, gesamt = 0, ohneListe = [];
for (const f of readdirSync(join(root, 'tools/native')).filter(n => /^gegenprobe-.*\.mjs$/.test(n)).sort()) {
  const quelle = readFileSync(join(root, 'tools/native', f), 'utf8');
  let faelle; try { faelle = listeAuswerten(quelle); } catch (e) { console.log(`?    ${f}: Liste nicht auswertbar (${e.message})`); ohneListe.push(f); continue; }
  if (!faelle) { ohneListe.push(f); continue; }
  // Verlangt die Gegenprobe selbst genau EIN Vorkommen, ist auch ein mehrdeutiger Anker tot (übersehen bei „Cursor geht beim Neuöffnen verloren“)
  const genauEiner = /split\((?:(?:fall|f)\.(?:alt|von)|alt|anchor)\)\.length\s*!==\s*2/.test(quelle);   // jede Schreibweise der Gegenproben (26.12.2026: „f.alt“ und „alt“ fehlten, ein mehrdeutiger Anker fiel erst in der CI auf)
  // Gegenproben, die am fertigen Bau der Browser-App sägen (Zeile „// ANKER-ORT: …“): dort nachsehen. Fehlt der Bau, ist das ein Fehler, kein „übersprungen“.
  const ort = /^\/\/ ANKER-ORT: (\S+)/m.exec(quelle)?.[1];
  for (const fall of faelle) for (const [d, a] of ort && fall.bild ? [] : anker(fall)) {
    if (a === '' || a === undefined) continue;
    if (typeof a === 'string' && a.length < 6) continue;   // „Kontrolle“-Fälle ersetzen oft eine kurze Zeile durch sich selbst
    gesamt++;
    const imBau = ort && join(fall.weiter ? 'www-weiter' : ort, d), z = ort ? [imBau, existsSync(join(root, imBau)) ? readFileSync(join(root, imBau), 'utf8') : ''] : datei(d), mehrfach = genauEiner && z && typeof a === 'string' && z[1].split(a).length > 2, lebt = !mehrfach && (z ? steht(a, z[1]) : irgendwo(a));
    const name = Array.isArray(fall) ? fall[0] : fall.name;
    if (!lebt) { tot++; console.log(`TOT  ${f}: „${name}“ – ${z ? z[0] : d}${mehrfach ? ' (steht mehrfach da)' : ''}: ${String(a).slice(0, 90).replace(/\n/g, '⏎')}`); }
    else if (liste) console.log(`ok   ${f}: „${name}“`);
  }
}
if (ohneListe.length) console.log(`(ohne erkennbare Fall-Liste: ${ohneListe.join(', ')})`);
console.log(`${gesamt} Anker geprüft, ${tot} tot`);
process.exit(tot ? 1 : 0);
