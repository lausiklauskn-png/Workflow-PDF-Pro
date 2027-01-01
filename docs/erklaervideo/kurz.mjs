// Kurzfassung (Klaus 2027-01-01 über HS-VIDEO): aus der vorhandenen Aufnahme geschnitten, kein Neudreh.
// Titel, Eröffnung mit den sieben Punkten, je Punkt ein Ausschnitt, Schlusskarte mit Hinweis auf das ganze Handbuch.
//   node aufnahme.mjs                    (ganze Aufnahme → _roh/quer)
//   node aufnahme.mjs --nur=kurzschluss  (Schlusskarte → _roh/probe)
//   node kurz.mjs && MUSIK=… MUSIK_LAUT=1 node schnitt.mjs kurz
// Die Zeiten sind Sekunden im ganzen Video (kapitel.json hilft beim Nachziehen nach einer neuen Aufnahme).
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HIER = path.dirname(fileURLToPath(import.meta.url)), ROH = path.join(HIER, '_roh');
const FENSTER = process.env.FENSTER ? JSON.parse(process.env.FENSTER) : [
  ['Titel', 0, 4.2], ['Überblick', 4.2, 34.0],
  ['Scannen', 115.5, 121.8], ['Durchsuchen', 159.0, 164.8], ['Bearbeiten', 204.5, 211.0], ['Ausfüllen', 301.0, 309.0],
  ['Übersetzen', 412.5, 418.8], ['Prüfen', 188.0, 195.0], ['Sichern', 508.5, 513.6],
];
const lies = n => JSON.parse(fs.readFileSync(path.join(ROH, n, 'zeiten.json'), 'utf8'));
const Q = lies('quer'), P = lies('probe');
const aus = { W: Q.W, H: Q.H, bilder: [], klicks: [], szenen: [], tempi: [], auflagen: [] };
// Schild am Bildrand: die Ausschnitte zeigen das Schild der Langfassung; darüber kommt ein Streifen mit dem Schild der
// Kurzfassung (node aufnahme.mjs --dev --nur=kurzschilder). Nummer = Platz in der Eröffnung.
const LAGE = JSON.parse(fs.readFileSync(path.join(ROH, 'schilder', 'lage.json'), 'utf8'));
const schild = { Scannen: 1, Durchsuchen: 2, Bearbeiten: 3, 'Ausfüllen': 4, 'Übersetzen': 5, 'Prüfen': 6, Sichern: 7 };
let jetzt = 1000;   // laufende Zeit der Kurzfassung
// Weiche Blende (0,3 s) zwischen zwei Ausschnitten: neun gemischte Standbilder aus dem letzten Bild davor und dem
// ersten Bild danach. Zwischen Titel und Überblick nicht, die zwei gehören zusammen.
const BLENDE = 0.3, STUFEN = 9; let blendeNr = 0;
function blende(nachDatei) {
  const vor = aus.bilder[aus.bilder.length - 1]; if (!vor) return;
  const A = path.join(ROH, 'kurz', 'bilder', vor.datei), B = path.join(ROH, 'kurz', 'bilder', nachDatei); blendeNr++;
  for (let j = 1; j <= STUFEN; j++) {
    const name = `blende-${blendeNr}-${j}.jpg`, w = (j / (STUFEN + 1)).toFixed(3);
    execFileSync(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-i', A, '-i', B, '-filter_complex', `[0][1]blend=all_expr='A*(1-${w})+B*${w}'`, '-q:v', '2', path.join(ROH, 'kurz', 'bilder', name)]);
    aus.bilder.push({ datei: name, t: jetzt + (j - 1) * BLENDE / STUFEN });
  }
  jetzt += BLENDE;
}
function stueck(Z, ordner, name, von, bis, weich) {
  const t0 = Z.bilder[0].t, a = t0 + von, e = bis == null ? Z.bilder[Z.bilder.length - 1].t + 0.04 : t0 + bis;
  // das Bild, das bei „von“ gerade steht, gehört dazu
  let i0 = Z.bilder.findIndex(b => b.t >= a); if (i0 > 0 && Z.bilder[i0].t > a) i0--;
  if (weich) blende(path.join('..', '..', ordner, 'bilder', Z.bilder[Math.max(0, i0)].datei));
  aus.szenen.push({ n: name, t: jetzt });
  if (weich && schild[name]) aus.auflagen.push({ datei: path.join(ROH, 'schilder', schild[name] + '.png'), x: LAGE.x, y: LAGE.y, von: jetzt - BLENDE / 2, bis: jetzt + (e - a) + BLENDE / 2 });
  for (let i = Math.max(0, i0); i < Z.bilder.length && Z.bilder[i].t < e; i++) aus.bilder.push({ datei: path.join('..', '..', ordner, 'bilder', Z.bilder[i].datei), t: jetzt + Math.max(0, Z.bilder[i].t - a) });
  for (const k of Z.klicks || []) if (k >= a && k < e) aus.klicks.push(jetzt + k - a);
  jetzt += e - a;
}
fs.rmSync(path.join(ROH, 'kurz'), { recursive: true, force: true }); fs.mkdirSync(path.join(ROH, 'kurz', 'bilder'), { recursive: true });
FENSTER.forEach(([name, von, bis], i) => stueck(Q, 'quer', name, von, bis, i > 1));
stueck(P, 'probe', 'Schluss', 0, null, true);
aus.beginn = aus.bilder[0].t;
for (const a of aus.auflagen) { a.von -= aus.beginn; a.bis -= aus.beginn; }
fs.mkdirSync(path.join(ROH, 'kurz', 'bilder'), { recursive: true });
fs.writeFileSync(path.join(ROH, 'kurz', 'zeiten.json'), JSON.stringify(aus));
console.log(`kurz: ${aus.bilder.length} Bilder, ${(jetzt - 1000).toFixed(1)} s, ${aus.klicks.length} Klicks`);
