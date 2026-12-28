// Gegenprobe zu tools/native/test-bibliothek-neu.mjs: jede Sabotage (alter Stand oder ein Riegel weg) muss die Probe ROT machen.
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur die geänderten Dateien echt) und fährt die zuständigen Teile.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Kontrolle: das unveränderte Bündel muss grün sein.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), JS = 'native/native-bibliothek.js', CSS = 'native/native-bibliothek.css', FILES = 'native/native-files.js', KCSS = 'native/native-karten.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'BCDEFGHJIKLMNOPQRSTUVW', gruen: true },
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
  { name: '280 px: Name unter der Kachel', teil: 'D', datei: JS, alt: 'const zuBreit = () => (nameUnter() && kids.filter(k => !k.hidden).length > 2) || kopf', neu: 'const zuBreit = () => kopf' },
  { name: 'Handy: Wörter unter den Kacheln', teil: 'D', datei: CSS, alt: '.wpp-leiste .wpp-k-wort, .wpp-leiste .wpp-ocr-knopf .wpp-ocr-wort { display: none; }', neu: '' },
  { name: 'Handy: Kacheln wieder 44 groß (über die Maße)', teil: 'D', datei: CSS, alt: '  .wpp-leiste .wpp-k, .wpp-mehr { width: 2.5rem; height: 2.5rem; }', neu: '  .wpp-leiste .wpp-k, .wpp-mehr { width: 2.75rem; height: 2.75rem; }' },
  { name: '„⋯“ an der Karte wieder 44 px', teil: 'L', datei: KCSS, alt: '.wpp-dok-mehr { position: absolute; right: .125rem; bottom: .125rem; width: 1.75rem; height: 1.5rem;', neu: '.wpp-dok-mehr { position: absolute; right: .125rem; bottom: .125rem; width: 2.75rem; height: 2.75rem;' },
  { name: 'Sortier-Kasten nicht unter dem Chip', teil: 'E', datei: JS, alt: 'function sortLage() {', neu: 'function sortLage() { return;' },
  { name: 'Richtungspfeil dreht nicht um', teil: 'E', datei: JS, alt: 'window.WFPListeUmgedreht = sortAb;', neu: 'window.WFPListeUmgedreht = () => false;' },
  { name: 'Angebot kommt nach „Später“ gleich wieder', teil: 'F', datei: JS, alt: "nein.addEventListener('click', () => { spaeter = frageJetzt(); angebotZeigen(); });", neu: "nein.addEventListener('click', () => { angebot.hidden = true; });" },
  { name: 'Angebot auch bei eingeschalteter Bedeutung', teil: 'F', datei: JS, alt: "try { return w.bedeutung.BED.zustand !== 'aus'; }", neu: 'try { return false; }' },
  { name: 'Zeile der Bedeutung bleibt sichtbar, wenn bereit', teil: 'F', datei: CSS, alt: 'html.wpp-neu:not(.wpp-bed-sichtbar) #bedeutungLeiste { display: none !important; }', neu: '' },
  { name: 'Haken-Reihe der Quellen bleibt in der Suchzeile', teil: 'G', datei: CSS, alt: 'html.wpp-neu #wppUeberall [data-pro-ue-quellen] { display: none !important; }', neu: '' },
  { name: 'Chip übersieht den Tresor', teil: 'G', datei: JS, alt: "quelleAn('tresor') && tresorDa ?", neu: 'false ?' },
  { name: 'keine „Suchen auch in“ in den Einstellungen', teil: 'G', datei: JS, alt: "const backup = $('stSicherung'); if (!backup ||", neu: "const backup = $('stSicherung'); if (true ||" },
  { name: 'Prüfen-Kachel zeigt die Leiste nicht', teil: 'H', datei: CSS, alt: 'html.wpp-neu:not(.wpp-zeig-pruefen) #pruefAlle', neu: 'html.wpp-neu #pruefAlle' },
  { name: 'Import-Kästen bleiben in der Daueransicht', teil: 'BI', datei: CSS, alt: 'html.wpp-neu #sc-bib .import-leiste { display: none !important; }', neu: '' },
  // Ordnerzeile (Klaus 21.12.2026: auch 50+ Ordner nur EINE Zeile)
  { name: 'alter Stand: alle Ordner-Pillen in der Zeile', teil: 'K', datei: JS, alt: 'blatt.append(blattSuche, ol, blattMehr, blattMenue); document.body.append(blatt);', neu: 'blatt.append(blattSuche, blattMehr, blattMenue); document.body.append(blatt); z.append(ol);' },
  { name: 'Zeile bricht um', teil: 'K', datei: CSS, alt: 'html.wpp-neu .wpp-ordner-zeile { flex-wrap: nowrap; align-items: center; margin-bottom: .375rem; }', neu: 'html.wpp-neu .wpp-ordner-zeile { flex-wrap: wrap; margin-bottom: .375rem; } .wpp-ow-zuletzt-ort { flex: none !important; overflow: visible !important; }' },
  { name: 'zuletzt-Chips werden nicht gekürzt (abgeschnitten)', teil: 'K', datei: JS, alt: 'for (const b of [...zuletztOrt.children].reverse()) { if (zuletztOrt.scrollWidth <= zuletztOrt.clientWidth + 1) break; b.hidden = true; }', neu: '' },
  { name: 'Handy: zuletzt-Chips in der Zeile', teil: 'K', datei: JS, alt: 'const ids = schmal() ? [] :', neu: 'const ids = false ? [] :' },
  { name: 'Blatt klappt beim Ziehen nicht auf', teil: 'K', datei: JS, alt: 'if (zieht && !blattAuf) blattSetzen(true);', neu: 'if (false) blattSetzen(true);' },
  { name: 'Blatt rollt beim Ziehen nicht (50 Ordner)', teil: 'K', datei: JS, alt: 'if (v) blattRollen = setInterval(', neu: 'if (false) blattRollen = setInterval(' },
  { name: 'kein Suchfeld bei vielen Ordnern', teil: 'K', datei: JS, alt: 'if (blattSuche.hidden !== !viele) blattSuche.hidden = !viele;', neu: '' },
  { name: 'Suchfeld filtert nicht', teil: 'K', datei: JS, alt: "blattSuche.addEventListener('input', filtern);", neu: '' },
  { name: 'Blatt bleibt nach der Wahl offen', teil: 'K', datei: JS, alt: "if (ev.target.closest?.('.ordner-chip')) setTimeout(() => blattSetzen(false), 0);", neu: '' },
  { name: 'Ableger nicht eingerückt', teil: 'K', datei: JS, alt: "ab = namen.some(m => m !== n && n.startsWith(m + ' · '))", neu: 'ab = false' },
  { name: 'Blattzeilen wieder 44 px', teil: 'K', datei: CSS, alt: 'html.wpp-neu body .wpp-ordner-blatt .ordner-chip { width: 100%; height: auto; min-height: 2.25rem;', neu: 'html.wpp-neu body .wpp-ordner-blatt .ordner-chip { width: 100%; height: auto; min-height: 2.75rem;' },
  { name: 'langer Ordnername rollt das Blatt quer', teil: 'K', datei: CSS, alt: 'min-width: 0; white-space: normal; overflow-wrap: anywhere; line-height: 1.25;', neu: 'min-width: 0; white-space: nowrap;' },
  { name: 'Schieber-Balken im Blatt', teil: 'K', datei: CSS, alt: 'html.wpp-neu .wpp-ordner-blatt .wfsch { display: none !important; }', neu: '' },
  // Nachtrag HS-WPP: 6 px zur Suche, Umbenennen/Löschen im „⋯“ des Blatts, „+ Ordner“ fest unten
  { name: 'Ordnerzeile klebt an der Suche', teil: 'K', datei: CSS, alt: ' margin-bottom: .375rem; }   /* 6 px bis zur Suche */', neu: ' }' },
  { name: 'Umbenennen/Löschen wieder als Zeile in der Bibliothek', teil: 'K', datei: CSS, alt: 'html.wpp-neu #ordnerAktionen [data-ren], html.wpp-neu #ordnerAktionen [data-del], html.wpp-neu #ordnerAktionen [data-ausgabe] { display: none; }', neu: '' },
  { name: 'kein „⋯“ im Blatt', teil: 'K', datei: JS, alt: 'if (blattMehr.hidden !== !zeig) blattMehr.hidden = !zeig;', neu: '' },
  { name: '„⋯“ ohne Löschen', teil: 'K', datei: JS, alt: ", ['[data-del]', 'ordnerLoeschen', '🗑']]", neu: ']' },
  { name: 'Löschen ohne Rückfrage', teil: 'K', datei: JS, alt: 'const ziel = kernAkt(sel); blattSetzen(false); ziel?.click();', neu: "const ziel = kernAkt(sel); blattSetzen(false); ziel?.click(); if (sel === '[data-del]') setTimeout(() => document.querySelector('.dlg [data-j]')?.click(), 0);" },
  { name: '„+ Ordner“ rollt mit weg', teil: 'K', datei: CSS, alt: '  position: sticky; bottom: 0; flex: none; background: #fff; }', neu: '  flex: none; }' },
  { name: 'alter Stand: das ganze Blatt rollt', teil: 'K', ersetze: [
    [CSS, 'display: flex; flex-direction: column; overflow: visible; box-sizing: border-box;', 'display: block; overflow: auto; box-sizing: border-box;'],
    [CSS, 'flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto;', 'overflow: visible;'],
    [CSS, '  position: sticky; bottom: 0; flex: none; background: #fff; }', '  flex: none; }']] },
  { name: 'Handy: Sortier-Chip mit Text', teil: 'K', datei: JS, alt: "const text = schmal() ? '' : t('sortieren') + ': ' + art;", neu: "const text = t('sortieren') + ': ' + art;" },
  { name: 'Kartenfuß dauerhaft', teil: 'L', datei: KCSS, alt: ', html.wpp-neu #dokGitter > .dok > .dok-akt { display: none; }', neu: ' { display: none; }' },
  { name: '„Noch nicht geprüft“ dauerhaft', teil: 'L', datei: KCSS, alt: ' html.wpp-neu #dokGitter .dok-info > .dok-pruefung,', neu: '' },
  { name: 'Handy: bildschirmhohe Karten', teil: 'L', datei: KCSS, alt: '  html.wpp-neu #dokGitter > .dok { flex-direction: row; flex-wrap: wrap; align-items: center; min-height: 3.25rem; }', neu: '' },
  { name: 'Tablet: große Karten (4 Spalten, 1.0.30)', teil: 'L', datei: KCSS, alt: 'grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));', neu: 'grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));' },
  { name: 'kein „⋯“ an den Karten', teil: 'L', datei: JS, alt: 'kartenAnpassen(); sortBeschriften();', neu: 'sortBeschriften();' },
  { name: 'Suche doppelt: Bibliothek auch in der Liste', teil: 'M', datei: JS, alt: "if (app && app.checked) { app.checked = false; app.dispatchEvent(new Event('change')); }", neu: "if (app && !app.checked) { app.checked = true; app.dispatchEvent(new Event('change')); }" },
  { name: 'Tresor-Treffer über den Karten', teil: 'M', datei: JS, alt: 'if (ue && g && g.nextElementSibling !== ue) g.after(ue);', neu: '' },
  { name: 'Toast groß, mehrzeilig', teil: 'N', datei: CSS, alt: 'html.wpp-neu .toast { white-space: normal;', neu: 'html.wpp-neu .toast { white-space: normal; padding: 1rem; max-width: 12rem !important;' },
  { name: 'Lampen-Pille des Knotens bleibt im Kopf', teil: 'O', ersetze: [
    [JS, "if (netz) { const z = ziel(zeig.aktiv, 'wppFeldAktiv'); if (netz.parentElement !== z) z.append(netz); }", ''],
    [CSS, 'html.wpp-neu header.kopf > .floh-knopf, html.wpp-neu header.kopf > .marke, html.wpp-neu header.kopf > .netzleiste,', 'html.wpp-neu header.kopf > .floh-knopf, html.wpp-neu header.kopf > .marke,']] },
  { name: 'Feld ohne Schalter „Mit Beschreibung“', teil: 'P', datei: JS, alt: "kopf.append(titel, sw, zu);", neu: 'kopf.append(titel, zu);' },
  { name: 'Beschreibung nicht gemerkt', teil: 'P', datei: JS, alt: "try { localStorage.setItem(MIT_BESCHR, cb.checked ? '1' : '0'); }", neu: 'try { void 0; }' },
  // Abnahme main 447d1cf (21.12.2026)
  { name: 'Blatt der Karte liegt unter den Nachbarn (Tablet)', teil: 'Q', datei: KCSS, alt: 'html.wpp-neu #dokGitter > .dok.wpp-auf { overflow: visible; z-index: 19; }', neu: '' },
  { name: 'Hinweis eine Zeile, abgeschnitten', teil: 'R', datei: CSS, alt: 'white-space: normal; overflow-wrap: anywhere; bottom: var(--wpp-toast-unten,', neu: 'white-space: nowrap; bottom: var(--wpp-toast-unten,' },
  { name: 'Hinweis verdeckt den Fuß des Dokuments', teil: 'R', datei: JS, alt: '    ueberallNichts(); angebotLage(); toastLage();', neu: '    ueberallNichts(); angebotLage();' },
  { name: 'Knopf im Hinweis unter 24 px', teil: 'R', datei: CSS, alt: 'flex: none; min-height: 1.5rem; margin-left: .25rem;', neu: 'flex: none; margin-left: .25rem;' },
  { name: 'Angebot bei Treffern groß', teil: 'S', datei: JS, alt: "if (angebot.classList.contains('wpp-schmal') !== treffer) angebot.classList.toggle('wpp-schmal', treffer);", neu: '' },
  { name: 'Hinweise: Text nur auf seiner eigenen Höhe zu treffen', teil: 'S', datei: CSS, alt: 'inset: calc((100% - 44px) / 2) 0; }', neu: 'inset: 0; }' },
  { name: 'Hinweise: wieder dicke Knöpfe', teil: 'S', datei: CSS, alt: 'html.wpp-neu .sicherung-erinnerung > .knopf { border: 0; border-radius: 6px; background: none;', neu: 'html.wpp-neu .sicherung-erinnerung > .knopf { border: 0; border-radius: 6px; background: #eee;' },
  { name: 'Angebot: Knopf ohne Größe', teil: 'S', datei: JS, alt: "t(zu ? 'bedNeu' : 'einschaltenMb')", neu: "t(zu ? 'bedNeu' : 'einschalten')" },
  { name: 'Angebot: Knöpfe überdecken Satz und ⓘ', teil: 'S', datei: CSS, alt: 'flex: 1 1 min-content; min-width: min-content; display: flex;', neu: 'flex: 1 1 auto; min-width: 0; display: flex;' },
  { name: 'Angebot klebt an den Treffern', teil: 'S', datei: CSS, alt: 'html.wpp-neu .wpp-bed-angebot { margin-top: .375rem; }', neu: '' },
  { name: '„Nichts gefunden.“ des Tresors zwischen Treffern und Angebot', teil: 'S', datei: CSS, alt: 'html.wpp-neu #wppUeberall.wpp-ue-nichts { display: none; }', neu: '' },
  { name: 'Speichern: gelber Balken zusätzlich', teil: 'T', datei: FILES, alt: "if (toast && document.documentElement.classList.contains('wpp-neu')) { line.hidden = true; toast(text); return; }", neu: '' },
  { name: 'Punkt klebt am „⋯“', teil: 'U', datei: KCSS, alt: '.wpp-dok-offen { position: absolute; top: 50%; right: calc(100% + .1875rem);', neu: '.wpp-dok-offen { position: absolute; top: 50%; right: 100%;' },
  { name: 'lange Namen am Handy abgeschnitten', teil: 'U', datei: KCSS, alt: 'white-space: normal; overflow-wrap: anywhere; word-break: normal; -webkit-hyphens: auto; hyphens: auto; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 1.2; }', neu: 'line-height: 1.2; }' },
  { name: 'zweizeiliger Name macht die Zeile 60 px (CI 612f91c)', teil: 'U', datei: KCSS, alt: 'padding: .125rem; padding-inline: .625rem 4rem; }', neu: 'padding: .5rem; padding-inline: .625rem 4rem; }' },
  // Zweite Abnahme (21.12.2026)
  { name: 'Handy: Auswahl-Kreis auf dem Punkt', teil: 'U', datei: KCSS, alt: '  .wpp-dok-offen { top: -.25rem; right: .625rem; transform: none; }', neu: '' },
  { name: 'Name im Kopf unter 24 px', teil: 'V', datei: CSS, alt: 'box-sizing: border-box; height: 1.5rem; padding-top: .25rem; line-height: 1.25rem; }', neu: '}' },
  { name: 'Version im Kopf unter 24 px', teil: 'V', datei: CSS, alt: 'box-sizing: border-box; height: 1.5rem; min-width: 1.5rem; padding-bottom: .375rem; line-height: 1.125rem; }', neu: '}' },
  { name: 'Handy: Kopf wird höher', teil: 'V', datei: CSS, alt: '.wpp-marke { margin-block: -.125rem; }', neu: '' },
  { name: 'zuletzt benutzte Ordner 22 px', teil: 'V', datei: CSS, alt: '.wpp-ow-zuletzt { flex: none; height: 1.5rem;', neu: '.wpp-ow-zuletzt { flex: none; height: 1.375rem;' },
  { name: 'Anzahl schaut hinter dem „⋯“ hervor', teil: 'K', datei: CSS, alt: '.ordner-chip[data-neu]::after { content: "";', neu: '.ordner-chip[data-neu]::after {' },
  { name: '„Ordner ausgeben“ fehlt im „⋯“', teil: 'W', datei: JS, alt: "['[data-ausgabe]', 'ordnerAusgeben', '📤'], ", neu: '' },
  { name: '„Ordner ausgeben“ ohne Wirkung', teil: 'W', datei: JS, alt: 'blattSetzen(false); ziel?.click();', neu: "blattSetzen(false); if (sel !== '[data-ausgabe]') ziel?.click();" },
  { name: 'DEMO-Marke 22 px', teil: 'U', datei: CSS, alt: 'html.wpp-neu #wppDemoMarke { height: 1.5rem; border-radius: 12px; }', neu: '' },
  // Erster Stand dieser Arbeit (gemessen: 2400 Änderungen in 2 s Ruhe): Werte immer neu gesetzt UND der Beobachter reagiert auf unveränderte Werte.
  { name: 'Schleife: immer neu gesetzt, Beobachter ohne Vergleich', teil: 'J', datei: JS, ersetze: [
    ["const attr = (e, a, v) => { if (e && e.getAttribute(a) !== String(v)) e.setAttribute(a, String(v)); };", "const attr = (e, a, v) => { if (e) e.setAttribute(a, String(v)); };"],
    ["const neuWenn = (e, schluessel, bauen) => { if (e && e.dataset.wppStand !== schluessel) { e.dataset.wppStand = schluessel; bauen(); } };", "const neuWenn = (e, schluessel, bauen) => { if (e) bauen(); };"],
    ["\n      || (m.type === 'attributes' && m.target.getAttribute(m.attributeName) === m.oldValue)", '']] }
];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-bib-gp-')), echt = ['index.html', JS, CSS, FILES, KCSS];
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
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-bibliothek-neu.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: fall.teil }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0;
  const grund = rot ? grundVon(r) : '';
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
