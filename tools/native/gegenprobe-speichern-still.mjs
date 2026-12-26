// Gegenprobe zu tools/native/test-speichern-still.mjs: mit je einer Sabotage muss die Probe ROT werden, aus dem genannten Grund (soll).
// Kontrolle: das unveränderte Bündel ist grün. NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), NV = 'native/native-vault.js', D = 'native/native-dokument.js', C = 'native/native-dokument.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEF', gruen: true },
  { name: 'gelber Balken wieder da', teil: 'AB', datei: NV, alt: "window.dispatchEvent(new CustomEvent('wpp:speichern',{detail:{stand}}));}", neu: "window.dispatchEvent(new CustomEvent('wpp:speichern',{detail:{stand}}));let b=document.getElementById('nativeVaultStatus');if(!b){b=document.createElement('p');b.id='nativeVaultStatus';b.style.cssText='position:fixed;z-index:20001;bottom:.5rem;inset-inline:.5rem;background:#fff3cd';document.body.append(b);}b.hidden=!stand;b.textContent='Wird verschlüsselt gespeichert …';}", soll: ['1000 px:', 'Bibliothek: nichts erscheint'] },
  { name: 'Schrift ohne festen Platz (Kopf rückt)', teil: 'A', datei: C, alt: "height: .875rem; padding-inline-start: .5rem;", neu: "padding-inline-start: .5rem;", soll: ['nichts rückt'] },
  { name: 'Schrift mit Fläche', teil: 'A', datei: C, alt: ".wpp-dok-speicher { flex: 1 1 1.5rem;", neu: ".wpp-dok-speicher { background: #fff3cd; flex: 1 1 1.5rem;", soll: ['kleine Schrift neben der Unterzeile'] },
  { name: '360 px: Wort abgeschnitten statt Zeichen', teil: 'A', datei: D, alt: "if (wort && b.scrollWidth > b.clientWidth) {", neu: "if (false) {", soll: ['360 px: kleine Schrift neben der Unterzeile'] },
  { name: 'Kurzform auch, wo das Wort passt', teil: 'A', datei: D, alt: "if (wort && b.scrollWidth > b.clientWidth) {", neu: "if (wort) {", soll: ['1000 px'] },
  { name: 'Kurzform nach fester Breite statt nach Platz', teil: 'A2', datei: D, alt: "if (wort && b.scrollWidth > b.clientWidth) {", neu: "if (wort && innerWidth < 420) {", soll: ['px, Schrift +'] },
  { name: 'jedes kurze Schreiben zeigt etwas', teil: 'B', datei: NV, alt: "melden('laeuft');},1200);", neu: "melden('laeuft');},0);", soll: ['kurzes Schreiben bleibt still'] },
  { name: 'Fehler beim Schreiben wird nicht gesagt', teil: 'C', datei: NV, alt: "if(nichtGespeichert){const p=", neu: "if(false){const p=", soll: ['nativeNichtGespeichert'] },
  { name: 'gesperrte Ablage behauptet „nicht gespeichert“', teil: 'C', datei: NV, alt: "nichtGespeichert=nichtGespeichert||schreibt;", neu: "nichtGespeichert=true;", soll: ['nur gesperrt: kein falscher Fehler'] },
  { name: '„gespeichert und geprüft“, bevor es im Tresor steht', teil: 'D', datei: NV, alt: "dialog.dataset.ablage='writing';", neu: "dialog.dataset.ablage='saved';", soll: ['noch nicht fertig'] },
  { name: 'unterbrochene Übernahme ohne jedes Zeichen', teil: 'E', datei: NV, alt: "document.body.append(panel);panel.showModal();},1200);", neu: "},1200);", soll: ['nativeUebernahme'] },
  { name: 'gescheiterte Übernahme: Dialog ohne Knopf bleibt stehen', teil: 'F', datei: NV, alt: '}finally{clearTimeout(uebernahmeZeigen.uhr);}', neu: 'clearTimeout(uebernahmeZeigen.uhr);}finally{}', soll: ['kein Dialog ohne Knopf darüber'] },
];
/* Bündel mit genau einer geänderten Datei; alles andere sind Verweise */
async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-still-gp-')), [ordner, name] = (fall.datei || '/').split('/');
  for (const e of await readdir(WWW)) if (e !== ordner) await symlink(join(WWW, e), join(ziel, e));
  if (!ordner) return ziel;
  await mkdir(join(ziel, ordner));
  for (const e of await readdir(join(WWW, ordner))) if (e !== name) await symlink(join(WWW, ordner, e), join(ziel, ordner, e));
  const s = await readFile(join(WWW, fall.datei), 'utf8'); if (s.split(fall.alt).length !== 2) throw new Error('toter Anker: ' + fall.name);
  await writeFile(join(ziel, fall.datei), s.replace(fall.alt, () => fall.neu)); return ziel;
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel; try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-speichern-still.mjs')], { env: { ...process.env, WWW: ziel, TEIL: fall.teil, FOTOS: '' }, encoding: 'utf8', timeout: 600000 });
  const aus = (r.stdout || '') + (r.stderr || ''), rot = r.status !== 0, fehlt = (fall.soll || []).filter(x => !aus.includes(x));
  const zeit = rot && /^ZEIT/.test(grundVon(r)) ? 'ZEIT ' : '', gruende = zeit + [...aus.matchAll(/error: [|'-]*\s*([^\n]*)/g)].map(x => x[1]).filter(x => !/subtests? failed/.test(x)).join(' · ').slice(0, 300);
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + gruende : ''); if (rot) durch++; }
  else if (rot && !fehlt.length) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', gruende); }
  else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— FALSCHER GRUND, erwartet: ' + fehlt.join(' · ') + ' — bekommen: ' + gruende : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
