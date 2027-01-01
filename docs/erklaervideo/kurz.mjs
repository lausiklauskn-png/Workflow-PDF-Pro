// Kurzfassung (Klaus 2027-01-01 über HS-VIDEO): aus der vorhandenen Aufnahme geschnitten, kein Neudreh.
// Titel, Eröffnung mit den sieben Punkten, je Punkt ein Ausschnitt, Schlusskarte mit Hinweis auf das ganze Handbuch.
//   node aufnahme.mjs                    (ganze Aufnahme → _roh/quer)
//   node aufnahme.mjs --nur=kurzschluss  (Schlusskarte → _roh/probe)
//   node kurz.mjs && MUSIK=… MUSIK_LAUT=1 node schnitt.mjs kurz
// Die Zeiten sind Sekunden im ganzen Video (kapitel.json hilft beim Nachziehen nach einer neuen Aufnahme).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url)), ROH = path.join(HIER, '_roh');
const FENSTER = process.env.FENSTER ? JSON.parse(process.env.FENSTER) : [
  ['Titel', 0, 4.2], ['Überblick', 4.2, 34.0],
  ['Scannen', 115.5, 121.8], ['Durchsuchen', 159.0, 164.8], ['Bearbeiten', 204.5, 211.0], ['Ausfüllen', 301.0, 309.0],
  ['Übersetzen', 412.5, 418.8], ['Prüfen', 188.0, 195.0], ['Sichern', 508.5, 513.6],
];
const lies = n => JSON.parse(fs.readFileSync(path.join(ROH, n, 'zeiten.json'), 'utf8'));
const Q = lies('quer'), P = lies('probe');
const aus = { W: Q.W, H: Q.H, bilder: [], klicks: [], szenen: [], tempi: [] };
let jetzt = 1000;   // laufende Zeit der Kurzfassung
function stueck(Z, ordner, name, von, bis) {
  const t0 = Z.bilder[0].t, a = t0 + von, e = bis == null ? Z.bilder[Z.bilder.length - 1].t + 0.04 : t0 + bis;
  // das Bild, das bei „von“ gerade steht, gehört dazu
  let i0 = Z.bilder.findIndex(b => b.t >= a); if (i0 > 0 && Z.bilder[i0].t > a) i0--;
  aus.szenen.push({ n: name, t: jetzt });
  for (let i = Math.max(0, i0); i < Z.bilder.length && Z.bilder[i].t < e; i++) aus.bilder.push({ datei: path.join('..', '..', ordner, 'bilder', Z.bilder[i].datei), t: jetzt + Math.max(0, Z.bilder[i].t - a) });
  for (const k of Z.klicks || []) if (k >= a && k < e) aus.klicks.push(jetzt + k - a);
  jetzt += e - a;
}
for (const [name, von, bis] of FENSTER) stueck(Q, 'quer', name, von, bis);
stueck(P, 'probe', 'Schluss', 0, null);
aus.beginn = aus.bilder[0].t;
fs.mkdirSync(path.join(ROH, 'kurz', 'bilder'), { recursive: true });
fs.writeFileSync(path.join(ROH, 'kurz', 'zeiten.json'), JSON.stringify(aus));
console.log(`kurz: ${aus.bilder.length} Bilder, ${(jetzt - 1000).toFixed(1)} s, ${aus.klicks.length} Klicks`);
