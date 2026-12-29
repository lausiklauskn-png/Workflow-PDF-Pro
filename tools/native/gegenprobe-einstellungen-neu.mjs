// Gegenprobe zu tools/native/test-einstellungen-neu.mjs: jede Sabotage (alter Stand oder ein Riegel weg) muss die Probe ROT machen.
// Legt je Fall eine Kopie des Bündels an (Verweise auf www/, nur die geänderten Dateien echt) und fährt die zuständigen Teile.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Kontrolle: das unveränderte Bündel muss grün sein.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), JS = 'native/native-einstellungen.js', BIBCSS = 'native/native-bibliothek.css', CSS = 'native/native-einstellungen.css', CHEF = 'native/pro-chefcode.js', ANG = 'native/native-angaben.js', NETZ = 'native/native-netz.js', LESE = 'native/native-lesekern.js', SPR = 'native/native-sprache-texte.js', WO = 'native/native-wo-liegt-was.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'BCDEFGHJKLNOP', gruen: true },
  { name: 'alter Stand: Modul nicht im Bündel', teil: 'B', datei: 'index.html', alt: /<script defer src="native\/native-einstellungen\.js[^"]*"><\/script>\n?/, neu: '' },
  { name: 'mehrere Abschnitte bleiben offen', teil: 'B', datei: JS, alt: 'const x = g.sek[a.k], auf = a.k === g.offen;', neu: 'const x = g.sek[a.k], auf = a.k === g.offen || !x.rumpf.hidden;' },
  { name: 'Hinweise der KI offen (nicht hinter ⓘ)', teil: 'B', datei: JS, alt: "    if (!P?.info || x.info.querySelector('.pro-info')) return;", neu: '    return;' },
  { name: 'Kästen im Kasten (Rand bleibt)', teil: 'B', datei: CSS, alt: '.dlg.wpp-einst .wpp-es-rumpf > .pro-kasten { border: 0; border-radius: 0; padding: 0; margin: 0; background: none; }', neu: '' },
  { name: 'Knöpfe 40 px', teil: 'B', datei: CSS, alt: '  height: auto; min-height: 1.75rem; padding: .25rem .625rem; border: 1px solid var(--es-linie); border-radius: 6px; font-size: .8125rem; font-weight: 600;', neu: '  height: auto; min-height: 2.5rem; padding: .25rem .625rem; border: 1px solid var(--es-linie); border-radius: 6px; font-size: .8125rem; font-weight: 600;' },
  { name: 'Chips 28 px', teil: 'B', datei: CSS, alt: '.dlg.wpp-einst .wpp-sr-wahl .pro-knopf[role=radio] { height: 1.5rem;', neu: '.dlg.wpp-einst .wpp-sr-wahl .pro-knopf[role=radio] { height: 1.75rem;' },
  { name: 'Abschnittszeilen 60 px', teil: 'B', datei: CSS, alt: 'gap: .5rem; height: 2.25rem; padding: 0 .375rem; margin: 0;', neu: 'gap: .5rem; height: 3.75rem; padding: 0 .375rem; margin: 0;' },
  { name: 'offener Abschnitt nicht gemerkt', teil: 'B', datei: JS, alt: "try { if (k) localStorage.setItem(MERK, k); else localStorage.removeItem(MERK); }", neu: 'try { void k; }' },
  { name: 'ⓘ in der Zeile öffnet den Abschnitt nicht', teil: 'B', datei: JS, alt: "if (ev.target.closest('.pro-info') && gebaut?.offen !== a.k) oeffnen(a.k, { infoBleibt: true });", neu: 'void ev;' },
  { name: 'Knopf heißt wie der Abschnitt („Tresor & Ablage“)', teil: 'B', datei: JS, alt: "const wort = t(offen ? 'woArbeiten' : 'aendern'),", neu: "const wort = b.dataset.wppEsName," },
  { name: 'Pro-App-Verbund bleibt groß im Tresor-Abschnitt', teil: 'B', datei: JS, alt: "if (e.matches('#stNativeProVerbund, .native-verbund-eintrag, [data-pro-info-inhalt=\"verbund-karte\"], [data-pro-link]')) return 'weiteres';", neu: "if (e.matches('#stNativeProVerbund, .native-verbund-eintrag, [data-pro-info-inhalt=\"verbund-karte\"], [data-pro-link]')) return 'ablage';" },
  { name: 'Satz „Speicher“ offen statt hinter ⓘ', teil: 'B', datei: JS, alt: "    if (sp && P?.info && !sp.closest('[data-wpp-es-ablage-info]')) {", neu: "    if (false) {" },
  { name: '„aktuell“ grün', teil: 'B', datei: JS, alt: "setzen('updates', t('aktuell'), 'neutral');", neu: "setzen('updates', t('aktuell') + ' ✓', 'gut');" },
  { name: 'Handy: kein Vollbild-Blatt', teil: 'C', datei: CSS, alt: /  \.wpp-einst-grund \{ padding: 0; align-items: stretch; \}\n  \.dlg\.wpp-einst \{[^}]*\}\n/, neu: '' },
  { name: 'Handy: Zurück schließt gleich das Blatt', teil: 'C', datei: JS, alt: "zurueck.addEventListener('click', () => { if (gebaut?.offen) oeffnen(null); else schliessenEinst(); });", neu: "zurueck.addEventListener('click', () => schliessenEinst());" },
  { name: 'Handy: Querrollen (Inhalt breiter als das Blatt)', teil: 'C', datei: CSS, alt: '.wpp-es-rumpf > * { max-width: 100%; margin: 0; }', neu: '.wpp-es-rumpf > * { min-width: 26rem; margin: 0; }' },
  { name: 'Ablage? grün statt rot', teil: 'D', datei: JS, alt: "else if (ts === 'ablage') setzen('ablage', t('ablageOffen'), 'offen');", neu: "else if (ts === 'ablage') setzen('ablage', t('ablageOffen'), 'gut');" },
  { name: 'Sicherung nie offen', teil: 'D', datei: JS, alt: "else setzen('sicherung', t('sicherungOffen'), 'offen');", neu: "else setzen('sicherung', t('sicherungOffen'), 'neutral');" },
  { name: 'Sicherung immer grün', teil: 'D', datei: JS, alt: "if (zuletzt && Date.now() - zuletzt.getTime() < TAGE_SICHERUNG * 864e5) setzen", neu: "if (true) setzen" },
  { name: 'Update? nicht rot', teil: 'D', datei: JS, alt: "if (neu) setzen('updates', t('updateOffen', { v: still?.version || version }).replace('  ', ' '), 'offen');", neu: "if (neu) setzen('updates', t('updateOffen', { v: still?.version || version }).replace('  ', ' '), 'neutral');" },
  { name: '„Tresor & Ablage“ nicht Hauptknopf, solange offen', teil: 'D', datei: JS, alt: "if (b.hasAttribute('data-wpp-es-haupt') !== offen) b.toggleAttribute('data-wpp-es-haupt', offen);", neu: '' },
  { name: 'Arabisch: Titel bleiben deutsch', teil: 'E', datei: JS, alt: "ablage: ['Tresor & Ablage', 'Vault & storage', 'Сейф и хранилище', 'الخزنة والتخزين'],", neu: "ablage: ['Tresor & Ablage', 'Vault & storage', 'Сейф и хранилище', 'Tresor & Ablage'],"},
  { name: 'Arabisch: Zeile links nach rechts', teil: 'E', datei: CSS, alt: '.wpp-es-tipp:hover {', neu: '.wpp-es-tipp { direction: ltr; }\n.wpp-es-tipp:hover {' },
  { name: 'Unterblatt ohne ×', teil: 'G', datei: JS, alt: '    kopf.append(zurueck, platz, zu); d.prepend(kopf);', neu: '    kopf.append(zurueck, platz); d.prepend(kopf);' },
  { name: 'Unterblatt: Erklärsätze offen', teil: 'G', datei: JS, alt: 'const ERKLAERT = 70;', neu: 'const ERKLAERT = 9999;' },
  { name: 'Unterblatt: Knöpfe 40 px', teil: 'G', datei: CSS, alt: '.wpp-ub :is(.knopf, .pro-knopf), .wpp-ub button:where(:not(.pro-info):not(.wpp-es-rund):not(.wahl)) {\n  height: auto; min-height: 1.75rem;', neu: '.wpp-ub :is(.knopf, .pro-knopf), .wpp-ub button:where(:not(.pro-info):not(.wpp-es-rund):not(.wahl)) {\n  height: auto; min-height: 2.5rem;' },
  { name: 'Unterblatt: am Handy kein Vollbild', teil: 'G', datei: CSS, alt: '  dialog.native-vault-dialog.wpp-ub { width: 100%; max-width: none; height: 100%; height: 100vh; height: 100dvh; max-height: none; margin: 0; border: 0; border-radius: 0; }', neu: '' },
  // („Kasten im Kasten“ in Unterblättern: keines der Fenster hat heute einen Pro-Kasten – die Probe wacht trotzdem darüber, eine Sabotage träfe nichts.)
  { name: 'Unterblatt: Sprachen nicht als Chips', teil: 'G', datei: CSS, alt: '.wpp-ub .sprach-liste .wahl { width: auto;', neu: '.wpp-ub .sprach-liste .wahl { width: auto; min-height: 2.5rem !important;' },
  { name: 'Unterblatt: Browser-Dateifeld („Choose File“)', teil: 'G', datei: JS, alt: '    dateiKnopf(d);\n', neu: '' },
  { name: 'Unterblatt: „Schließen“ in Tresor & Ablage sichtbar', teil: 'G', datei: CSS, alt: 'dialog.native-vault-dialog.wpp-ub [data-vault="close"] { display: none; }', neu: '' },
  { name: 'Unterblatt: × schließt Tresor & Ablage nur halb (bleibt im DOM)', teil: 'G', datei: JS, alt: "const eigen = d.querySelector('[data-vault=\"close\"], [data-vault=\"cancel\"], [data-pro-action=\"close\"], [data-pro-action=\"cancel\"]'); if (eigen) { eigen.click(); return; }", neu: '' },
  // Meine Angaben (native-angaben.js) als eigener Abschnitt direkt nach „Tresor & Ablage“
  { name: 'Angaben: kein eigener Abschnitt (bleiben bei der Texterkennung)', teil: 'B', datei: JS, alt: "    if (e.matches('#wppAngaben')) return 'angaben';", neu: '' },
  { name: 'Angaben: „keine“ grün', teil: 'B', datei: JS, alt: "else if (angabenZahl === 0) setzen('angaben', t('keine'), 'neutral');", neu: "else if (angabenZahl === 0) setzen('angaben', t('keine'), 'gut');" },
  { name: 'Angaben: Zahl folgt dem Eintragen nicht', teil: 'B', datei: JS, alt: "  window.addEventListener('wpp:angaben', () => { if (gebaut) angabenFragen(); });", neu: '' },
  { name: 'Angaben: Felder 40 px', teil: 'B', datei: CSS, alt: '.dlg.wpp-einst #wppAngaben .wpp-ang-z input, .dlg.wpp-einst #wppAngaben .wpp-ang-z select { height: 1.75rem; min-height: 0;', neu: '.dlg.wpp-einst #wppAngaben .wpp-ang-z input, .dlg.wpp-einst #wppAngaben .wpp-ang-z select { height: 2.5rem; min-height: 0;' },
  // Abnahme HS-WPP: Chips ≥ 24 px; ‹ zurück in die Liste, × schließt die Einstellungen
  { name: 'Chips 22 px (Spracherkennung)', teil: 'B', datei: CSS, alt: '.dlg.wpp-einst .wpp-sr-wahl .pro-knopf[role=radio] { height: 1.5rem;', neu: '.dlg.wpp-einst .wpp-sr-wahl .pro-knopf[role=radio] { height: 1.375rem;' },
  { name: 'Chips 22 px (Sprache der App)', teil: 'G', datei: CSS, alt: '.wahl { width: auto; display: inline-flex; align-items: center; height: 1.5rem;', neu: '.wahl { width: auto; display: inline-flex; align-items: center; height: 1.375rem;' },
  { name: '‹ in „Bibliothek sichern“ schließt alles', teil: 'G', datei: JS, alt: "      if (vonSicherung && !d.isConnected) window.__wfpdf?.dlg?.einstellungen?.();\n", neu: '' },
  { name: '× im Unterblatt lässt die Einstellungen offen', teil: 'G', datei: JS, alt: "      if (liste && !offenesBlatt(d)) allesZu();", neu: '      void liste;' },
  { name: '„Sichern“ ohne Einstellungen: ‹ öffnet sie trotzdem', teil: 'G', datei: JS, alt: "const vonSicherung = name === 'sicherung' && Date.now() - sicherungGetippt < 2000;", neu: "const vonSicherung = name === 'sicherung';" },
  { name: '‹ am breiten Schirm fehlt', teil: 'G', datei: CSS, alt: '.wpp-ub[data-wpp-ub-liste] .wpp-ub-zurueck { display: inline-flex; }', neu: '' },
  { name: 'Chefcode: Kasten bleibt auf „nicht geladen“ stehen', teil: 'H', datei: CHEF, alt: 'uhr = setTimeout(nachsehen, NACHSEHEN_MS);\n        return z;', neu: 'return z;' },
  { name: 'Angaben: „Speichern“ unten verwirft die Person', teil: 'J', datei: JS, alt: "if (!b || durch || !A?.ungesichert?.()) return;", neu: "return;" },
  { name: 'Angaben: beim Schließen (Esc) still verworfen', teil: 'J', datei: ANG, alt: "if (kasten && !kasten.element.isConnected && !laeuft", neu: "if (false && !laeuft" },
  { name: 'Angaben: × schließt, obwohl nicht gespeichert werden konnte', teil: 'J', datei: JS, alt: "    if (angabenZuerst(() => schliessenEinst())) return;\n", neu: '' },
  { name: 'Angaben: Abschnittswechsel sichert nicht', teil: 'J', datei: JS, alt: "if (!still && g.offen !== 'angaben' && window", neu: "if (false && window" },
  { name: 'Angaben: andere Person antippen verwirft', teil: 'J', datei: ANG, alt: "if ((a === 'auf' || a === 'neu') && ungesichert())", neu: 'if (false)' },
  { name: 'Angaben: nach Fehlschlag Eingaben weg', teil: 'J', datei: ANG, alt: "gescheitert = true; hinweis(T('fehler')); return false;", neu: "gescheitert = true; await malen(); return false;" },
  { name: 'Angaben: nach Fehlschlag und Esc beim Öffnen übermalt', teil: 'J', datei: ANG, alt: "if (gescheitert && formular()) hinweis(T('fehler')); else if (!laeuft) malen();", neu: 'malen();' },
  { name: 'Angaben: Entfernen ohne Rückgängig', teil: 'J', datei: ANG, alt: "toast(T('entfernt'), async function () {", neu: "void (async function () {" },
  { name: 'Angaben: Rückgängig hängt hinten an', teil: 'J', datei: ANG, alt: 'j.personen.splice(Math.max(0, platz), 0, weg)', neu: 'j.personen.push(weg)' },
  { name: 'Angaben: Inhalt ohne Bezeichnung fällt weg', teil: 'J', datei: ANG, alt: 'if (n || w) p.frei.push', neu: 'if (n) p.frei.push' },
  { name: 'Angaben: Hinweis verdeckt „Speichern“ am Handy', teil: 'J', datei: BIBCSS, alt: '.toast:has(~ #modals > .dlg-grund) { bottom: auto !important; }', neu: '.toast:has(~ #modals > .dlg-grund) { top: auto !important; bottom: .5rem !important; }' },   // seit Kern 1.2.26 steht der Hinweis bei offenem Fenster oben
  { name: 'Netz: „eigenes Netz“, solange es lädt', teil: 'H', datei: JS, alt: "lage === 'fehlt' ? '…' : ", neu: '' },
  { name: 'Netz: Grund am Handy abgeschnitten', teil: 'K', datei: CSS, alt: '#wppNetz .pro-zustand { white-space: normal;', neu: '#wppNetz .pro-zustand {' },
  { name: 'Sprachen: Netz-Kasten deutsch', teil: 'K', datei: NETZ, alt: "'Answer in the network'", neu: "'Im Netz antworten'" },
  { name: 'Sprachen: „Belegt: …“ kommt nicht zur Sprachschicht', teil: 'K', datei: JS, alt: /    for \(const b of \[kopf, liste, fuss, alt,[^\n]*\n/, neu: '' },
  { name: 'Sprachen: Texterkennung in RU englisch', teil: 'K', datei: LESE, alt: "ru: ru, ar: ar }[spr()] || en", neu: "ar: ar }[spr()] || en" },
  { name: 'Sprachen: ein Satz der Spracherkennung fehlt', teil: 'K', datei: SPR, alt: "['Umschalten', ", neu: "['Umschalten!', " },
  { name: 'Sprachen: „Wo liegt was?“ in AR deutsch', teil: 'K', datei: WO, alt: 'ru:RU,ar:AR}', neu: 'ru:RU}' },
  { name: 'Sprachen: breite Schrift schiebt das ⓘ aus dem Bild', teil: 'K', datei: CSS, alt: '.dlg.wpp-einst .native-verbund-eintrag { display: inline-flex; flex-wrap: wrap;', neu: '.dlg.wpp-einst .native-verbund-eintrag { display: inline-flex;' },
  { name: 'Sprachen: breite Schrift schneidet lange Knöpfe ab', teil: 'K', datei: CSS, alt: /line-height: 1\.2; white-space: normal; flex-shrink: 0;/g, neu: 'line-height: 1.2; white-space: nowrap;' },
  { name: 'Sprachen: nach dem Wechsel alte Kästen', teil: 'K', datei: JS, alt: "sprachWechsel = !!gebaut;", neu: '' },
  { name: 'Hintergrund: Eingabe nicht gesichert', teil: 'L', datei: ANG, alt: "    var f = formular(); if (!f || laeuft || nebenbei || !ungesichert()) return;", neu: '    return;' },
  { name: 'Hintergrund: „Abbrechen“ lässt die Person stehen', teil: 'L', datei: ANG, alt: "var z = zwischen; zwischen = null; if (!z) return;", neu: 'zwischen = null; return;' },
  { name: 'Hintergrund: Formular klappt zu', teil: 'L', datei: ANG, alt: "zwischen = war; basis = text;", neu: "zwischen = war; basis = text; offen = null; await malen();" },
  { name: 'Unbekannter Kasten verschwindet', teil: 'F', datei: JS, alt: "e.tagName === 'H3' ? 'alt' : z || 'weiteres');", neu: "e.tagName === 'H3' ? 'alt' : z || 'alt');" },
  // Klaus 22.12.2026: Einstellungen nur einmal, Speicher verständlich
  { name: 'Speicher fast voll: kein Hinweis', teil: 'P', datei: JS, alt: 'frei >= 0 && frei < 3e9) || $(', neu: 'frei >= 0 && frei < 0) || $(' },
  { name: 'Speicher fast voll: Hinweis bei jedem Start', teil: 'P', datei: JS, alt: "localStorage.setItem(VOLL, String(Date.now()));", neu: '' },
  { name: 'Speicher fast voll: Woche verbraucht, ohne dass ihn jemand sah', teil: 'P', datei: JS, alt: " || !ort.parentElement.getClientRects().length) return;", neu: ') return;' },
  { name: 'Speicher fast voll: zwei Kästen übereinander', teil: 'P', datei: BIBCSS, alt: 'html.wpp-neu #sicherungErinnerung { display: none; }', neu: '' },
  { name: 'Speicher fast voll: Hinweis ohne Dokumente', teil: 'P', datei: JS, alt: " || !(window.__wfpdf?.S?.docs?.length || window.__wfpdf?.S?.kaputt?.length)) return;", neu: ') return;' },
  { name: 'zweites, rohes Einstellungsfenster bleibt stehen', teil: 'N', datei: JS, alt: '      if (gebaut) nurEins();\n', neu: '' },
  { name: 'rohes Fenster kurz sichtbar', teil: 'N', datei: CSS, alt: 'html.wpp-es-da #modals .dlg-grund:not(.wpp-einst-grund):has(#stAnb) { visibility: hidden; }', neu: '' },
  { name: 'zeigen() öffnet nur die Liste, wenn der Kasten erst dazukommt', teil: 'N', datei: JS, alt: "g.wartet = k && g.sek[k] && g.sek[k].s.hidden ? k : '';", neu: "g.wartet = '';" },
  { name: 'Haken mit 18 px Tippfläche', teil: 'N', datei: CSS, alt: 'min-height: 1.75rem; padding-block: .3125rem; }', neu: '}' },
  { name: 'Lizenzen offen im Abschnitt Texterkennung', teil: 'N', datei: LESE, alt: "}).join('') + '</div>' + (ausfall", neu: "}).join('') + '</div>Apache-2.0' + (ausfall" },
  { name: 'zeigen() springt nicht zum Abschnitt', teil: 'N', datei: JS, alt: 'pruefen(); if (gebaut && k) oeffnen(k); return !!gebaut; },', neu: 'pruefen(); return !!gebaut; },' },
  { name: 'Speicher: Satz des Kerns bleibt („Belegt … darf löschen“)', teil: 'O', datei: JS, alt: ' void speicherSatz();', neu: '' },
  { name: 'Speicher: wenig Platz wird verschwiegen', teil: 'O', datei: JS, alt: "if (frei >= 0 && frei < 3e9) teile.push(t('spWenig'));", neu: '' },
  { name: 'Speicher: Modelle als Dokumente gezählt', teil: 'O', datei: JS, alt: '(Number(e.usage) || 0) - vorrat', neu: '(Number(e.usage) || 0)' },
];

async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-es-gp-')), echt = ['index.html', JS, CSS, CHEF, ANG, NETZ, LESE, SPR, WO, BIBCSS];
  for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (!echt.includes('native/' + e)) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  for (const rel of echt) {
    let s = await readFile(join(WWW, rel), 'utf8');
    if (fall.datei === rel) { const vorher = s; s = s.replace(fall.alt, fall.neu); if (s === vorher) throw new Error('toter Anker: ' + fall.name); }
    await writeFile(join(ziel, rel), s);
  }
  return ziel;
}

const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-einstellungen-neu.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: fall.teil }, encoding: 'utf8', timeout: 900000 });
  const rot = r.status !== 0;
  const grund = rot ? grundVon(r) : '';
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + grund : ''); if (rot) durch++; }
  else if (rot) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', grund.slice(0, 140)); }
  else { durch++; console.log('GRÜN ', fall.name, '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
