// Gegenprobe zu tools/native/test-ocr-schrift.mjs und test-ocr-haenger.mjs: jede Sabotage muss die Probe ROT machen, und zwar aus dem erwarteten Grund (soll).
// Je Fall eine Kopie des Bündels (Verweise auf www/, nur die geänderte Datei echt). NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), S = 'native/native-ocr-schrift.js', O = 'native/native-ocr.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'A,B,C,D,E,F', datei: null, gruen: true },
  { name: 'alter Stand: Schrift wird nicht geprüft', teil: 'B', datei: O, alt: 'var SCH = window.WPPOcrSchrift && opt.erzeugen ?', neu: 'var SCH = false ?', soll: 'ru:scan: Seitentext' },
  { name: 'Textschicht der PDF nur Fragezeichen', teil: 'B', datei: O, alt: '!window.__kyrNurFragezeichen', neu: 'false', soll: 'ru:scan: Textschicht' },
  { name: 'nach einer kyrillischen Seite wieder von vorn', teil: 'B', datei: S, alt: 'warKyr = true; return { r: g, kyrillisch: true };', neu: 'return { r: g, kyrillisch: true };', soll: 'beginnt gleich mit rus\\+deu' },
  { name: 'nur rus statt rus+deu (gemischte Seite)', teil: 'B', datei: S, alt: "var SPRACHEN = 'rus+deu'", neu: "var SPRACHEN = 'rus'", soll: 'mix:scan' },
  { name: 'jede Seite wird versucht (Deutsch langsamer)', teil: 'C', datei: S, alt: 'return a.sicher < ZEILE_SCHLECHT && a.n >= 4; });\n      if (!genau && (', neu: 'return a.n >= 4; });\n      if (false && (', soll: 'rus wird nie geladen|unverändert' },
  { name: 'Wortbau zählt nicht (blasse deutsche Zeile löst Versuch aus)', teil: 'C', datei: S, alt: "|| (echt(l) > ECHT_MAX && !alt('ohneWortbau'))", neu: '', soll: 'rus wird nie geladen' },
  { name: '„Genau“: ausgelassene Schrift fällt nicht auf', teil: 'D', datei: S, alt: "alt('genauOhne') ? [] : luecken(c, z)", neu: '[]', soll: 'zeile:scan' },
  { name: '„Genau“: kyrillische Zeile steht am Ende', teil: 'D', datei: S, alt: 'if (k >= 0) { li.splice(k, 0, z.l); return; }', neu: '', soll: 'zeile:scan' },
  { name: '„Genau“: eine Zeile verdrängt „Genau“ ganz', teil: 'D', datei: S, alt: 'if (genau && kz.length < gz.length * ANTEIL_GANZ)', neu: 'if (false)', soll: 'strictly deep-equal|paddle' },
  { name: 'Stapel prüfen liest weiter nur Deutsch', teil: 'E', datei: O, alt: "return alle[0] === 'deu' && window.WPPOcrSchrift ? window.WPPOcrSchrift.umhuellen(w, mit) : w;", neu: 'return w;', soll: 'Stapel:' },
  { name: '„Text ändern“ (eine Seite) liest nur Deutsch', teil: 'E', datei: O, alt: 'ecken: ecken, erzeugen: function (sprachen, beiFehler)', neu: 'ecken: ecken, erzeugenNicht: function (sprachen, beiFehler)', soll: 'eine Seite:' },
  { name: 'Fehler des Sprachmodells wirft in die Seite', teil: 'F', datei: S, alt: 'Promise.resolve(erzeugen(SPRACHEN, function (e) { nein(new Error(String((e && e.message) || e))); }))', neu: 'Promise.resolve(erzeugen(SPRACHEN))', soll: 'strictly deep-equal|Failed to fetch' },
  // test-ocr-haenger.mjs: „Genau“ antwortet nie
  { name: 'Stapel gibt nach 100 s selbst auf, bevor „Genau“ aufgibt', probe: 'test-ocr-haenger.mjs', teil: 'C', datei: 'native/native-stapel.mjs', alt: 'const r = await w.recognize(c, {}, { blocks: true, text: false });', neu: "const r = await Promise.race([w.recognize(c, {}, { blocks: true, text: false }), new Promise((_, nein) => setTimeout(() => nein(new Error('Frist')), 100000))]);", soll: 'Text steht da|selbst auf|hing wirklich' },
  { name: 'neue eigene Uhr eines Aufrufers fällt auf', probe: 'test-ocr-haenger.mjs', teil: 'A', datei: 'native/native-stapel.mjs', alt: 'const r = await w.recognize(c, {}, { blocks: true, text: false });', neu: "const r = await Promise.race([w.recognize(c, {}, { blocks: true, text: false }), uhr]);", soll: 'race' },
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-schrift-gp-')); if (f.gruen) return { ziel, www: WWW };
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e)); await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (e !== basename(f.datei)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('toter Anker'); await writeFile(join(ziel, f.datei), s.replace(f.alt, () => f.neu)); return { ziel, www: ziel };
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let k; try { k = await kopie(f); } catch (e) { console.log('TOT  ', f.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, 'tools/native', f.probe || 'test-ocr-schrift.mjs')], { env: { ...process.env, WWW: k.www, TEIL: f.teil }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0, aus = r.stdout || '', grund = ((aus.match(/error: (?:\|-\n\s*)?'?([^\n]*)/) || [])[1] || '').slice(0, 150), passt = !f.soll || new RegExp(f.soll).test(aus.replace(/^#.*$/gm, ''));
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grund : ''); if (rot) durch++; } else if (rot && passt) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund); } else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— FALSCHER GRUND: ' + grund : '— DURCHGERUTSCHT'); }
  await rm(k.ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
