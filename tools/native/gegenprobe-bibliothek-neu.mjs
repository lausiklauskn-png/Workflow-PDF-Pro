// Gegenprobe zu tools/native/test-bibliothek-neu.mjs: jede Sabotage (alter Stand oder ein Riegel weg) muss die Probe ROT machen.
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur die geänderten Dateien echt) und fährt die zuständigen Teile.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Kontrolle: das unveränderte Bündel muss grün sein.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), JS = 'native/native-bibliothek.js', CSS = 'native/native-bibliothek.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'BCDEFGHJIKLMNOP', gruen: true },
  { name: 'alter Stand: Modul nicht im Bündel', teil: 'B', datei: 'index.html', alt: /<script defer src="native\/native-bibliothek\.js[^"]*"><\/script>\n?/, neu: '' },
  { name: 'alte Kopfknöpfe bleiben sichtbar', teil: 'B', datei: CSS, alt: 'html.wpp-neu header.kopf > .kopf-rechts { display: none !important; }', neu: '' },
  { name: 'OCR-Knopf nicht in der Kachel (nur eine Ersatzkachel)', teil: 'B', datei: JS, alt: "r.map(a => a === 'ocr' ? ocrKachel() : kachel(a, 'leiste'))", neu: "r.map(a => kachel(a, 'leiste'))" },
  { name: 'Version nicht unter dem Namen', teil: 'B', datei: JS, alt: 'if (v && v.parentElement !== z) {', neu: 'if (false) {' },
  { name: 'Leiste nicht gemerkt', teil: 'C', datei: JS, alt: "try { localStorage.setItem(MERK, JSON.stringify({ reihe: r })); }", neu: 'try { leisteGemerkt = r; }' },
  { name: '„Leiste zurücksetzen“ immer da', teil: 'C', datei: JS, alt: 'const eigen = () => !!lesen();', neu: 'const eigen = () => true;' },
  { name: 'Ziehen aus dem Feld legt nichts in die Leiste', teil: 'C', datei: JS, alt: "    if (ziel && ziel.art === 'leiste') return leisteAnheften(key, ziel.key, ziel.nachher);\n    const kopf", neu: '    const kopf' },
  { name: 'Ziehen aus der Leiste nimmt nichts heraus', teil: 'C', datei: JS, alt: 'if (weit && y > lr.bottom + 24) return leisteLoesen(key);', neu: '' },
  { name: 'Einstellungen nicht im Feld', teil: 'C', datei: JS, alt: "'hilfe', 'video', 'neu', 'install', 'demo', 'einst'];", neu: "'hilfe', 'video', 'neu', 'install', 'demo'];" },
  { name: 'Aktivität verliert die Lampen beim Neuzeichnen', teil: 'C', datei: JS, alt: '    if (!feld || feld.hidden) return;\n    retten();', neu: '    if (!feld || feld.hidden) return;' },
  { name: 'Handy: alle fünf Kacheln', teil: 'D', datei: JS, alt: 'if (schmal() && ids.length > 3) {', neu: 'if (false) {' },
  { name: 'Handy: Wörter unter den Kacheln', teil: 'D', datei: CSS, alt: '.wpp-leiste .wpp-k-wort, .wpp-leiste .wpp-ocr-knopf .wpp-ocr-wort { display: none; }', neu: '' },
  { name: 'Handy: Kacheln wieder 44 groß (über die Maße)', teil: 'D', datei: CSS, alt: '  .wpp-leiste .wpp-k, .wpp-mehr { width: 2.5rem; height: 2.5rem; }', neu: '  .wpp-leiste .wpp-k, .wpp-mehr { width: 2.75rem; height: 2.75rem; }' },
  { name: '„⋯“ an der Karte wieder 44 px', teil: 'L', datei: CSS, alt: '.wpp-dok-mehr { position: absolute; right: .375rem; bottom: .375rem; width: 1.75rem; height: 1.75rem;', neu: '.wpp-dok-mehr { position: absolute; right: .375rem; bottom: .375rem; width: 2.75rem; height: 2.75rem;' },
  { name: 'Sortier-Kasten nicht unter dem Chip', teil: 'E', datei: JS, alt: "b.style.setProperty('--wpp-sort-top',", neu: "void ('--wpp-sort-top'," },
  { name: 'Richtungspfeil dreht nicht um', teil: 'E', datei: JS, alt: 'if (soll === ist) return;', neu: 'return;' },
  { name: 'Angebot kommt nach „Später“ gleich wieder', teil: 'F', datei: JS, alt: "nein.addEventListener('click', () => { spaeter = true; angebotZeigen(); });", neu: "nein.addEventListener('click', () => { angebot.hidden = true; });" },
  { name: 'Angebot auch bei eingeschalteter Bedeutung', teil: 'F', datei: JS, alt: '&& !bedAn() &&', neu: '&&' },
  { name: 'Zeile der Bedeutung bleibt sichtbar, wenn bereit', teil: 'F', datei: CSS, alt: 'html.wpp-neu:not(.wpp-bed-sichtbar) #bedeutungLeiste { display: none !important; }', neu: '' },
  { name: 'Haken-Reihe der Quellen bleibt in der Suchzeile', teil: 'G', datei: CSS, alt: 'html.wpp-neu #wppUeberall [data-pro-ue-quellen] { display: none !important; }', neu: '' },
  { name: 'Chip übersieht den Tresor', teil: 'G', datei: JS, alt: "quelleAn('tresor') && tresorDa ?", neu: 'false ?' },
  { name: 'keine „Suchen auch in“ in den Einstellungen', teil: 'G', datei: JS, alt: "const backup = $('stSicherung'); if (!backup ||", neu: "const backup = $('stSicherung'); if (true ||" },
  { name: 'Prüfen-Kachel zeigt die Leiste nicht', teil: 'H', datei: CSS, alt: 'html.wpp-neu:not(.wpp-zeig-pruefen) #pruefAlle', neu: 'html.wpp-neu #pruefAlle' },
  { name: 'Import-Kästen bleiben in der Daueransicht', teil: 'BI', datei: CSS, alt: 'html.wpp-neu #sc-bib .import-leiste { display: none !important; }', neu: '' },
  { name: 'Handy: Schieber-Balken unter den Chips', teil: 'K', datei: CSS, alt: 'html.wpp-neu .wpp-ordner-zeile > .wfsch { display: none !important; }', neu: '' },
  { name: 'Handy: Pillen abgeschnitten (kein Umbruch)', teil: 'K', datei: CSS, alt: 'html.wpp-neu .wpp-ordner-zeile > #ordnerLeiste { flex-wrap: wrap; overflow: visible; row-gap: 0; }', neu: '' },
  { name: 'Handy: Sortier-Chip mit Text', teil: 'K', datei: JS, alt: "const text = schmal() ? '' : t('sortieren') + ': ' + art;", neu: "const text = t('sortieren') + ': ' + art;" },
  { name: 'Kartenfuß dauerhaft', teil: 'L', datei: CSS, alt: 'html.wpp-neu #dokGitter .dok:not(.wpp-auf) .dok-akt,', neu: 'html.wpp-neu #dokGitter .dok:not(.wpp-auf) .wpp-nie,' },
  { name: '„Noch nicht geprüft“ dauerhaft', teil: 'L', datei: CSS, alt: 'html.wpp-neu #dokGitter .dok:not(.wpp-auf) .dok-pruefung:not(.warn):not(.laeuft) { display: none; }', neu: '' },
  { name: 'Handy: bildschirmhohe Karten', teil: 'L', datei: CSS, alt: 'html.wpp-neu #dokGitter .dok { flex-direction: row; flex-wrap: wrap; align-items: center; min-height: 3.25rem; }', neu: '' },
  { name: 'Tablet: große Karten (6 Spalten)', teil: 'L', datei: CSS, alt: 'grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: .75rem; }', neu: 'grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); gap: .75rem; }' },
  { name: 'kein „⋯“ an den Karten', teil: 'L', datei: JS, alt: 'kartenAnpassen(); sortBeschriften();', neu: 'sortBeschriften();' },
  { name: 'Suche doppelt: Bibliothek auch in der Liste', teil: 'M', datei: JS, alt: "if (app && app.checked) { app.checked = false; app.dispatchEvent(new Event('change')); }", neu: "if (app && !app.checked) { app.checked = true; app.dispatchEvent(new Event('change')); }" },
  { name: 'Tresor-Treffer über den Karten', teil: 'M', datei: JS, alt: 'if (ue && g && g.nextElementSibling !== ue) g.after(ue);', neu: '' },
  { name: 'Toast groß, mehrzeilig', teil: 'N', datei: CSS, alt: 'html.wpp-neu .toast { white-space: nowrap;', neu: 'html.wpp-neu .toast { white-space: normal; padding: 1rem; max-width: 12rem;' },
  { name: 'Lampen-Pille des Knotens bleibt im Kopf', teil: 'O', ersetze: [
    [JS, "if (netz) { const z = ziel(zeig.aktiv, 'wppFeldAktiv'); if (netz.parentElement !== z) z.append(netz); }", ''],
    [CSS, 'html.wpp-neu header.kopf > .floh-knopf, html.wpp-neu header.kopf > .marke, html.wpp-neu header.kopf > .netzleiste,', 'html.wpp-neu header.kopf > .floh-knopf, html.wpp-neu header.kopf > .marke,']] },
  { name: 'Feld ohne Schalter „Mit Beschreibung“', teil: 'P', datei: JS, alt: "kopf.append(titel, sw, zu);", neu: 'kopf.append(titel, zu);' },
  { name: 'Beschreibung nicht gemerkt', teil: 'P', datei: JS, alt: "try { localStorage.setItem(MIT_BESCHR, cb.checked ? '1' : '0'); }", neu: 'try { void 0; }' },
  // Erster Stand dieser Arbeit (gemessen: 2400 Änderungen in 2 s Ruhe): Werte immer neu gesetzt UND der Beobachter reagiert auf unveränderte Werte.
  { name: 'Schleife: immer neu gesetzt, Beobachter ohne Vergleich', teil: 'J', datei: JS, ersetze: [
    ["const attr = (e, a, v) => { if (e && e.getAttribute(a) !== String(v)) e.setAttribute(a, String(v)); };", "const attr = (e, a, v) => { if (e) e.setAttribute(a, String(v)); };"],
    ["const neuWenn = (e, schluessel, bauen) => { if (e && e.dataset.wppStand !== schluessel) { e.dataset.wppStand = schluessel; bauen(); } };", "const neuWenn = (e, schluessel, bauen) => { if (e) bauen(); };"],
    ["\n      || (m.type === 'attributes' && m.target.getAttribute(m.attributeName) === m.oldValue);", ';']] }
];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-bib-gp-')), echt = ['index.html', JS, CSS];
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of echt) {
    let s = await readFile(join(WWW, rel), 'utf8');
    // ersetze: [alt, neu] in fall.datei oder [datei, alt, neu] je Datei
    const liste = (fall.ersetze || [[fall.alt, fall.neu]]).map(e => e.length === 3 ? e : [fall.datei, ...e]).filter(e => e[0] === rel);
    for (const [, alt, neu] of liste) { const vorher = s; s = s.replace(alt, neu); if (s === vorher) throw new Error('toter Anker: ' + fall.name); }
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}

const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', join(root, 'tools/native/test-bibliothek-neu.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: fall.teil }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0;
  const grund = ((r.stdout || '').match(/error: '?([^\n]*)/) || [])[1] || '';
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
