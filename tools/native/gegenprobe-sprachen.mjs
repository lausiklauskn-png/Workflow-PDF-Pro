// Gegenprobe zu tools/native/test-sprachen.mjs: je Fall fehlt eine Übersetzung oder ein Anschluss – die Probe muss ROT werden und den
// erwarteten Text nennen. Kopie des Bündels je Fall (Verweise auf www/, nur die geänderte Datei echt). NUR_FALL="…" wie sonst.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), TEXTE = 'native/native-texte.js', DOK = 'native/native-dokument.js', CSS = 'native/native-stapel.css', INDEX = 'index.html';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', gruen: true },
  { name: 'alter Stand: Wörterbuch der Hülle fehlt', datei: INDEX, alt: /<script defer src="native\/native-texte\.js[^"]*"><\/script>\n?/, neu: '', grund: 'deutscher Resttext' },
  { name: '„Page 1 löschen“ (nur „Seite {}“ bekannt)', datei: TEXTE, alt: "['Seite {} löschen', ", neu: "['Seite {} löschen (weg)', ", grund: 'löschen' },
  { name: 'Ausgabe „Ausfüllbar“ deutsch', datei: DOK, alt: "esc(T('Ausfüllbar'))", neu: "'Ausfüllbar'", grund: 'Ausfüllbar' },
  { name: 'Farbnamen deutsch', datei: DOK, alt: "aria-label=\"' + esc(T(f.name)) + '\" title", neu: "aria-label=\"' + f.name + '\" title", grund: 'Gelb' },
  { name: 'Dokumentkopf „3 Seiten“ deutsch', datei: DOK, alt: "$('wppDokPille') ? T(n + (n === 1 ? ' Seite' : ' Seiten'))", neu: "$('wppDokPille') ? (kopf.querySelector('[data-dok-unter]').dataset.keinUe = '', n + ' Seiten')", grund: '3 Seiten' },
  { name: 'Zustand (geprüft) halb deutsch', datei: TEXTE, alt: /\['Zustand \(\{\}\): Prüfbericht/g, neu: "['Zustand weg ({}): Prüfbericht", grund: 'Prüfbericht' },
  { name: '„S. 1“ im Seitenraster', datei: DOK, alt: "(window.WPPTexte ? WPPTexte.seiteKurz(p.quelle + 1) : 'S. ' + (p.quelle + 1))", neu: "'S. ' + (p.quelle + 1)", grund: 'S. 1' },
  { name: 'Russisch fällt auf Englisch zurück', datei: TEXTE, alt: 'if (t === k || ', neu: 'if (true || ', grund: 'englischer Resttext' },
  { name: 'Stapel: Knöpfe abgeschnitten (360)', datei: CSS, alt: /flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 8px;([\s\S]*?)flex: 1 1 11rem; min-width: 0; ([\s\S]*?)\.wpp-stapel-liste li \.knopf \{ flex: none; \}/, neu: 'align-items: center; justify-content: space-between; gap: 8px;$1$2', grund: 'Knöpfe abgeschnitten' }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-spr-gp-')); if (f.gruen) return { ziel, www: WWW };
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== INDEX) await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if (e !== basename(f.datei)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  if (f.datei !== INDEX) await symlink(join(WWW, INDEX), join(ziel, INDEX));
  const s = await readFile(join(WWW, f.datei), 'utf8'), n = s.replace(f.alt, f.neu); if (n === s) throw new Error('toter Anker');
  await writeFile(join(ziel, f.datei), n); return { ziel, www: ziel };
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, schlecht = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  let k; try { k = await kopie(f); } catch (e) { console.log('TOT  ', f.name, '—', e.message); schlecht++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-sprachen.mjs')], { env: { ...process.env, WWW: k.www, FOTOS: '', NUR_SPRACHE: f.gruen ? '' : 'ru', NUR_BREITE: f.gruen ? '' : '360' }, encoding: 'utf8', timeout: 600000 });
  const rot = r.status !== 0, aus = String(r.stdout).replace(/\u00ad/g, ''), richtig = rot && aus.includes(f.grund || '');
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name); if (rot) schlecht++; }
  else if (richtig) { gefangen++; console.log('ROT  ', f.name, '— gefangen'); }
  else { schlecht++; console.log(rot ? 'FALSCHER GRUND' : 'GRÜN  DURCHGERUTSCHT', f.name, (aus.match(/deutscher Resttext[^\n]*/) || [''])[0].slice(0, 300)); }
  await rm(k.ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${schlecht} nicht in Ordnung`); process.exit(schlecht ? 1 : 0);
