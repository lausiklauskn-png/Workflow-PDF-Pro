// Gegenprobe zu tools/native/test-leiste-werkzeuge.mjs: jede Sabotage muss ROT werden, die Kontrolle grün bleiben. NUR_FALL="…" wählt aus.
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), JS = 'native/native-dokument.js', CSS = 'native/native-dokument.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGH', gruen: true },
  { name: 'niedriges Fenster: Griff schmaler als 24 px', teil: 'H', datei: CSS, alt: '.wpp-leiste-kopf { width: calc(100% + 6px); margin-inline: -3px; }', neu: '.wpp-leiste-kopf { }' },
  { name: 'Handy: Werkzeuge wieder neben der Leiste (Unterleiste)', teil: 'A', datei: JS, alt: "function drin() { return !!unter && !gast && klasse() === 'schmal'; }", neu: 'function drin() { return false; }' },
  { name: 'Handy: Leiste wird breiter', teil: 'A', datei: CSS, alt: '.wpp-wzleiste.drin { overflow: hidden; }', neu: '.wpp-wzleiste.drin { overflow: hidden; width: 7rem !important; }' },
  { name: 'Handy: Gruppen bleiben darüber stehen', teil: 'A', datei: CSS, alt: '.wpp-wzleiste.drin > .wpp-leiste-werkzeuge, ', neu: '' },
  { name: 'Handy: „Zurück“ rollt mit weg', teil: 'A', datei: CSS, alt: 'position: sticky; top: 0; left: 0; z-index: 2;', neu: 'position: relative;' },
  { name: 'Handy: rollt nicht, die letzten Werkzeuge fehlen', teil: 'A', datei: CSS, alt: 'background: none; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }', neu: 'background: none; overflow: hidden; scrollbar-width: none; } .wpp-unter.drin { flex-shrink: 0; }' },
  { name: '„Ausfüllen“ schließt nach dem ersten Werkzeug', teil: 'A', datei: JS, alt: "if (id === 'ausgabe' && w !== 'mehr') unterZu();", neu: "if (id !== 'markieren' && w !== 'mehr') unterZu();" },
  { name: 'Tablet: Spalte liegt auf dem Dokument', teil: 'B', datei: JS, alt: "unter.offsetWidth + 4 : 0),", neu: '0 : 0),' },
  { name: 'Tablet: Spalte auf der falschen Seite', teil: 'B', datei: JS, alt: "posJetzt().seite === 'l' ? L.right + 4 : L.left - unter.offsetWidth - 4", neu: "posJetzt().seite !== 'l' ? L.right + 4 : L.left - unter.offsetWidth - 4" },
  { name: 'Spalte bleibt beim Ziehen stehen', teil: 'C', datei: JS, alt: "if (unter && !drin() && !alt('spalteBleibt')) unterLage();", neu: '' },
  { name: 'Einklappen beendet das Werkzeug', teil: 'D', datei: JS, alt: "if (zu && (gast || alt('einklappenBeendet')))", neu: 'if (zu)' },
  { name: 'Tab ohne Zeichen des Werkzeugs', teil: 'D', datei: JS, alt: "stufe() === 'zu' && !alt('tabOhneWerkzeug') ? gewaehlt() : null", neu: 'null' },
  { name: 'Wörter abgeschnitten', teil: 'E', datei: CSS, alt: '.wpp-unter:not(.gast) .wpp-uk span { max-width: 100%; overflow-wrap: anywhere; }', neu: '.wpp-unter:not(.gast) .wpp-uk span { max-width: 100%; white-space: nowrap; overflow: hidden; }' },
  { name: 'Arabisch: Pfeil nicht gespiegelt', teil: 'E', datei: CSS, alt: '[dir="rtl"] > .wpp-unter-zurueck svg { transform: scaleX(-1); }', neu: '' },
  { name: 'Kurzwörter nur Deutsch', teil: 'E', datei: JS, alt: 'KURZ[id][spr()]', neu: 'KURZ[id][0]' },
  { name: 'Tastatur: Leiste unter dem Fensterrand', teil: 'F', datei: JS, alt: "leiste.style.top = Math.round(oben) + 'px';", neu: "leiste.style.top = Math.round(oben + 200) + 'px';" },
  { name: '„Ändern“ vorgewählt', teil: 'G', datei: JS, alt: "!alt('aendernVorgewaehlt')) klick('mAusfuellen');", neu: 'true) {}' },
  { name: 'kein weicher Rand', teil: 'G', datei: JS, alt: "da > 4 && !alt('ohneWeicherRand')", neu: 'false' },
  { name: '✦ springt nach oben auf „Seite 1 / 1“', teil: 'G', datei: 'native/pro-copilot.js', alt: 'zeile.height > 0 && ', neu: '' },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter(x => !nur || x.name.includes(nur))) {
  const datei = f.datei || JS, ziel = await mkdtemp(join(tmpdir(), 'wpp-lw-gp-')), alt = await readFile(join(WWW, datei), 'utf8'), neu = f.alt ? alt.replace(f.alt, () => f.neu) : alt;
  if (f.alt && neu === alt) { console.log('TOT  ', f.name); tot++; continue; }
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if ('native/' + e !== datei) await symlink(join(WWW, 'native', e), join(ziel, 'native', e)); await writeFile(join(ziel, datei), neu);
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', join(root, 'tools/native/test-leiste-werkzeuge.mjs')], { env: { ...process.env, WWW: ziel, TEIL: f.teil, FOTOS: '' }, encoding: 'utf8', timeout: 900000 }), rot = r.status !== 0;
  if (f.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', f.name); if (rot) durch++; } else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', ((/AssertionError[^\n]*\n?[^\n]*/.exec(r.stdout) || [''])[0]).replace(/\s+/g, ' ').slice(0, 160)); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
