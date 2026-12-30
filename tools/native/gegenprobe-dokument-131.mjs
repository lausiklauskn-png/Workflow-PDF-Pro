// Gegenprobe zu tools/native/test-dokument-131.mjs: jede Sabotage muss die Probe ROT machen, die Kontrolle bleibt grün.
// Schalter window.__dokAlt / window.__mark… oder eine Kopie des Bündels mit geänderter Datei. NUR_FALL="…" fährt nur passende Fälle.
import { grundVon } from './gp-grund.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), MARK = 'pro-markieren.js', MCSS = 'pro-markieren.css', DOK = 'native-dokument.js', DCSS = 'native-dokument.css';
const FAELLE = [
  { name: 'Kontrolle 1', teil: '1', gruen: true }, { name: 'Kontrolle 2', teil: '2', gruen: true }, { name: 'Kontrolle 3', teil: '3', gruen: true }, { name: 'Kontrolle 4', teil: '4', gruen: true }, { name: 'Kontrolle 5', teil: '5', gruen: true },
  { name: 'keine Leiste nach dem Strich', teil: '1', alt: { __markOhneLeiste: true } },
  { name: 'Leiste unter dem Wort', teil: '1', alt: { __markLeisteDrunter: true } },
  { name: 'Leiste schluckt den nächsten Strich', teil: '1', alt: { __markLeisteStoert: true } },
  { name: 'Leiste bleibt beim Weiterarbeiten stehen', teil: '1', datei: MARK, von: "document.addEventListener('pointerdown', function (e) { if (blatt && !e", zu: "document.addEventListener('pointerdown', function (e) { if (blatt && !blatt.kurz && !e" },
  { name: 'oben eng: Leiste liegt auf dem Wort', teil: '1', datei: MARK, von: "if (z.t - ab - bh >= f.t) { y = z.t - ab - bh; wo = 'ueber'; }", zu: "if (true) { y = Math.max(f.t, z.t - ab - bh); wo = 'ueber'; }" },
  { name: 'Farbwahl gilt nicht für den nächsten Strich', teil: '1', datei: MARK, von: 'if (neu.farbe) S.farbe = neu.farbe;', zu: '' },
  { name: 'Werkzeuge keine schmale Spalte', teil: '1', alt: { spalteBreit: true } },
  { name: 'Zettel verschwindet, während der Seitentext neu gelesen wird (alter Stand)', teil: '2', alt: { __markZettelWeg: true } },
  { name: 'Marke mit Notiz ohne Zettel', teil: '2', alt: { __markOhneZettel: true } },
  { name: 'Zettel liegt über dem Text', teil: '2', alt: { __markNotizMitte: true } },
  { name: 'Zettel nur 10 px', teil: '2', datei: MCSS, von: 'min-width: 24px;', zu: 'min-width: 10px;' },
  { name: '✓ schließt, ohne zu speichern', teil: '2', alt: { __markNotizVerwerfen: true } },
  { name: 'Maus darüber zeigt nichts', teil: '2', alt: { __markOhneHinweis: true } },
  { name: 'im Modus „Markieren“ öffnet der Zettel nicht', teil: '2', datei: MARK, von: 'if (z.zettelId && ', zu: 'if (false && ' },
  { name: 'Radieren auf dem Zettel löscht die Marke', teil: '2', datei: MARK, von: 'if (zt && zt.dataset.zuMarke != null)', zu: 'if (false)' },
  { name: 'Raster geht nur mit „Fertig“ zu (alter Stand)', teil: '3', alt: { rasterNurFertig: true } },
  { name: 'zweiter Tipp verwirft die Änderungen', teil: '3', datei: DOK, von: "if (!alt('rasterNurFertig')) ra.fertig();", zu: 'ra.schliessen();' },
  { name: 'Zurück schließt das ganze Dokument', teil: '3', datei: DOK, von: "if (!ra || location.hash === '#dok'", zu: "if (true || location.hash === '#dok'" },
  { name: 'Doppeltipp springt nicht zur Seite', teil: '3', datei: DOK, von: 'zu(); if (nach >= 0) zuSeite(nach); return;', zu: 'zu(); return;' },
  { name: 'Markieren und Feld-Editor zusammen', teil: '4', alt: { beideLeisten: true } },
  { name: 'Hinweis „Tippe auf die Stelle“ bleibt nach dem Setzen', teil: '4', alt: { platzHinweisBleibt: true } },
  { name: 'Reihe der Feldarten immer dazu', teil: '4', alt: { feldZeileDazu: true } },
  { name: 'Eingabefelder wieder hoch', teil: '4', datei: DCSS, von: '.ed-fuss .eig input:not([type="checkbox"]), .ed-fuss .eig select, .ed-fuss .eig textarea { min-height: 1.75rem; height: 1.75rem;', zu: '.ed-fuss .eig input:not([type="checkbox"]), .ed-fuss .eig select, .ed-fuss .eig textarea { min-height: 38px;' },
  { name: 'Zusammenführen mit festem Namen', teil: '5', datei: DOK, von: 'window.PDFLib, PROGRAMM());', zu: "window.PDFLib, 'Workflow PDF Pro');" },
  { name: 'Anmerkungen mit festem Namen', teil: '5', datei: MARK, von: "o.programm() : o.programm) || PROGRAMM;", zu: "'' : '') || PROGRAMM;" },
  { name: 'Kontrolle 6', teil: '6', gruen: true },
  { name: 'niedrig: beide Köpfe wie bisher', teil: '6', alt: { nieNiedrig: true } },
  { name: 'niedrig: Kopf springt beim Tippen', teil: '6', alt: { niedrigBeimTippen: true } },
  { name: 'niedrig: App-Kopf lässt sich nicht holen', teil: '6', datei: DOK, von: 'onclick = function () { appKopf(true); };', zu: 'onclick = function () {};' },
  { name: 'niedrig: App-Kopf bleibt nach dem Tipp ins Dokument', teil: '6', datei: DOK, von: "e.target.closest('#sc-ed, #wppWzLeiste')) appKopf(false);", zu: "false) appKopf(false);" },
  { name: 'niedrig: Leiste mit Wörtern angeschnitten', teil: '6', datei: DCSS, von: 'html.wpp-niedrig .wpp-wzleiste .wpp-werkzeug.wpp-werkzeug,', zu: '.wpp-nichts,' },
  { name: 'Kontrolle 8', teil: '8', gruen: true },
  { name: 'Strg + Mausrad zoomt nichts', teil: '8', alt: { ohneRad: true } },
  { name: 'Strg + Mausrad zoomt nicht auf den Zeiger', teil: '8', alt: { zoomOben: true } },
  { name: 'Strg + / − / 0 ohne Wirkung', teil: '8', alt: { ohneTasten: true } },
  { name: 'Strg-Rad kommt beim Browser an', teil: '8', datei: DOK, von: "alt('ohneRad')) return; e.preventDefault();", zu: "alt('ohneRad')) return;" },
  { name: 'Zoom auch unter einem offenen Fenster', teil: '8', datei: DOK, von: "return !!document.querySelector('dialog[open], #modals > .dlg-grund, .wpp-scan:not([hidden])');", zu: 'return false;' },
  { name: 'Lupe fehlt im Kopf', teil: '8', datei: DCSS, von: '.wpp-dok-zoom > svg { flex: none;', zu: '.wpp-dok-zoom > svg { display: none;' },
  { name: 'dicker roter Schieber', teil: '4', datei: DCSS, von: '.ed-fuss .wfsch-griff { top: 2px;', zu: '.wpp-nichts { top: 2px;' }
];

async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-131-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (e !== f.datei) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  const s = await readFile(join(WWW, 'native', f.datei), 'utf8'); if (s.split(f.von).length !== 2) throw new Error('toter Anker: ' + f.name);
  let neu = s.replace(f.von, () => f.zu); for (const [von, zu] of f.auch || []) { if (neu.split(von).length !== 2) throw new Error('toter Anker: ' + f.name); neu = neu.replace(von, () => zu); }
  await writeFile(join(ziel, 'native', f.datei), neu); return ziel;
}
const fahren = env => new Promise(r => { let aus = ''; const p = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, 'tools/native/test-dokument-131.mjs')], { env: { ...process.env, FOTOS: '', ...env } }); p.stdout.on('data', d => { aus += d; }); p.on('close', c => r({ c, aus })); });

const nur = process.env.NUR_FALL || '', offen = FAELLE.filter(f => f.name.includes(nur));
let gefangen = 0, durch = 0, tot = 0;
async function arbeiter() {
  for (let f; (f = offen.shift());) {
    let ziel = null; try { if (f.datei) ziel = await kopie(f); } catch (e) { console.log('TOT  ', e.message); tot++; continue; }
    const { c, aus } = await fahren({ NUR_TEIL: f.teil, DOK_ALT: JSON.stringify(f.alt || {}), ...(ziel ? { WWW: ziel } : {}) });
    const grund = c ? grundVon(aus) : '';
    if (f.gruen) { console.log(c ? 'ROT  ' : 'GRÜN ', f.name, c ? '— ' + grund : ''); if (c) durch++; }
    else if (c) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
    if (ziel) await rm(ziel, { recursive: true, force: true });
  }
}
await Promise.all(Array.from({ length: +(process.env.GP_PARALLEL || 3) }, arbeiter));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht (oder Kontrolle rot) · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
