// Gegenprobe zu tools/native/test-markieren-abnahme.mjs: jede Sabotage muss die Probe ROT machen, die Kontrolle bleibt grün.
// Schalter window.__mark… in native/pro-markieren.js oder eine Kopie des Bündels mit geänderter Datei (Verweise auf www/).
// Die Fälle laufen zu dritt nebeneinander (GP_PARALLEL). NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), JS = 'pro-markieren.js', CSS = 'pro-markieren.css', DOK = 'native-dokument.js';
const FAELLE = [
  { name: 'Kontrolle R', teil: 'R', gruen: true }, { name: 'Kontrolle W', teil: 'W', gruen: true }, { name: 'Kontrolle U', teil: 'U', gruen: true }, { name: 'Kontrolle N', teil: 'N', gruen: true }, { name: 'Kontrolle K', teil: 'K', gruen: true }, { name: 'Kontrolle A', teil: 'A', gruen: true }, { name: 'Kontrolle G', teil: 'G', gruen: true },
  { name: 'alter Stand: Rückgängig und Speichern ohne Prüfung des Dokuments', teil: 'A', alt: { __markOhnePruefung: true } },
  { name: 'Dokumentwechsel mitten im Schritt ohne Prüfung', teil: 'W', alt: { __markOhnePruefung: true } },
  { name: 'gleich große Seiten vertauscht: nicht erkannt', teil: 'G', alt: { __markOhneAbdruck: true } },
  { name: 'geschlossenes Dokument: gemerkte statt gespeicherte Bytes', teil: 'G', datei: JS, von: "return b ? { bytes: b, seiten: d.pages } : null; },", zu: "return b ? { bytes: window.__altBytes || b, seiten: d.pages } : null; },", auch: [["a.wo = a.wo || []; a.druck", "window.__altBytes = o.bytes(); a.wo = a.wo || []; a.druck"]] },
  { name: 'geschlossenes Dokument: an der laufenden Textschicht vorbei geschrieben', teil: 'G', datei: JS, von: 'return window.WPPDateiFolge ? window.WPPDateiFolge(k, tun) : tun();', zu: 'return tun();' },
  { name: 'speichern ohne Ausgangs-Bytes', teil: 'A', datei: JS, von: "await o.speichern(by, 'markierungen', quelle);", zu: "await o.speichern(by, 'markierungen');" },
  { name: 'Abweisung verwirft die Striche', teil: 'A', alt: { __markAbweisungFehler: true } },
  { name: 'nach einer Ablehnung nur neu rechnen, wenn sich o.bytes() schon geändert hat', teil: 'A', datei: JS, von: 'if (window.__markAbweisungFehler) throw e;', zu: 'if (kennung() === k && o.bytes() === quelle) throw e;' },
  { name: 'Seiten-Stand beim Rückgängig nicht geprüft', teil: 'A', datei: JS, von: 'if (!passt)', zu: 'if (false)', auch: [['if (!(await seitePasst(a, quelle, seiten)))', 'if (false)']] },
  { name: 'alter Stand: keine Warteschlange', teil: 'W', alt: { __markOhneSchlange: true } },
  { name: 'Strich erst nach dem Speichern zu sehen', teil: 'W', alt: { __markOffenUnsichtbar: true } },
  { name: 'schnelle Striche zoomen die Seite (keine Tippfläche)', teil: 'W', alt: { __markOhneFlaeche: true } },
  { name: 'fremde Markierungen nur nach Stelle in der Liste', teil: 'W', alt: { __markStelleBlind: true } },
  { name: 'kein Hinweis nach dem Markieren', teil: 'U', datei: JS, von: "if (zeigen) melden('Markiert', st);", zu: '' },
  { name: 'kein Strg+Z', teil: 'U', alt: { __markOhneTaste: true } },
  { name: 'Strg+Z greift auch im Textfeld', teil: 'U', datei: JS, von: "var z = e.target; if (z && z.closest", zu: 'var z = e.target; if (false && z.closest' },
  { name: 'erster Tipp nach dem Strich verschluckt', teil: 'U', alt: { __markSchwung: true } },
  { name: 'Hinweis verschluckt den Strich', teil: 'U', datei: JS, von: `e.target.closest('[role="status"]')`, zu: 'false' },
  // Teil VE = die Lücken einzeln (V ist die Drossel-Reihe: sie zeigt, dass es hält, findet einen einzelnen Fehler aber nur manchmal)
  { name: 'Kontrolle VE', teil: 'VE', gruen: true },
  { name: 'Strich weg: Seitentext scheitert einmal (alter Stand)', teil: 'VE', alt: { __markTextEinmal: true } },
  { name: 'Strich weg: Wechsel, bevor der Seitentext da ist (alter Stand)', teil: 'VE', alt: { __markWechselVerliert: true } },
  { name: 'Strich weg: System nimmt den Finger weg (alter Stand)', teil: 'VE', alt: { __markAbbruchVerwirft: true } },
  { name: 'Strich weg: kein Notstand, App beendet', teil: 'VE', alt: { __markOhneNotstand: true } },
  { name: 'Strich weg: Notstand wird nicht nachgetragen', teil: 'VE', datei: DOK, von: 'stricheMitLoeschen(); stricheNachtragen();', zu: 'stricheMitLoeschen();' },
  { name: 'Strich-Notstand bleibt nach dem Speichern liegen', teil: 'VE', datei: JS, von: 'await vergessen(batch.filter(function (a) { return bleibt.indexOf(a) < 0; }));', zu: '' },
  { name: 'Strich-Notstand: zweites Fenster trägt die Schritte der laufenden Sitzung nach', teil: 'VE', datei: DOK, von: "&& !da.has('wpp-striche-' + e.sitzung)", zu: '' },
  { name: 'Strich-Notstand enthält den ganzen Schritt samt Seitentext', teil: 'VE', alt: { __markNotstandVoll: true } },
  { name: 'Strich-Notstand enthält die markierten Wörter', teil: 'VE', datei: JS, von: 'r = Object.assign({}, r); delete r.text; return r;', zu: 'return r;' },
  { name: 'Strich-Notstand enthält den Text einer entfernten Markierung', teil: 'VE', datei: JS, von: "if (!nurFinden && m.notiz != null && (m.art === 'Text' || m.notizGesetzt || m.titel !== programm()))", zu: 'if (m.notiz != null)' },
  { name: 'Strich-Notstand erst nach dem Neulesen leer', teil: 'VE', datei: JS, von: 'await vergessen(batch.filter(function (a) { return bleibt.indexOf(a) < 0; }));', zu: '', auch: [['if (kennung() === k) await marken();', 'if (kennung() === k) await marken(); await vergessen(batch.filter(function (a) { return bleibt.indexOf(a) < 0; }));']] },
  { name: 'Strich-Notstand bleibt, wenn das Dokument gelöscht wird', teil: 'VE', datei: DOK, von: "if (fach === 'docs' && id) await stricheNotstand.wegVon(id)", zu: "if (false) await stricheNotstand.wegVon(id)" },
  { name: 'Strich weg: nachgetragen, bevor pdf-lib da ist', teil: 'VE', datei: DOK, von: 'while (!window.PDFLib || !window.pdfjsLib)', zu: 'while (false)' },
  { name: 'Strich nachgetragen, aber ohne Text der Markierung', teil: 'VE', datei: JS, von: 'await textDazu(e); return', zu: 'return' },
  { name: 'Strich: „nachgetragen“ behauptet, obwohl das Dokument weg ist', teil: 'VE', datei: DOK, von: 'if (r.eingetragen) meldung(', zu: 'meldung(' },
  { name: 'Strich weg: gescheiterter Schritt still aus dem Notstand gelöscht', teil: 'VE', alt: { __markFehlerVergisst: true } },
  { name: 'Strich weg: vorgemerkt, aber nicht gesagt', teil: 'VE', datei: DOK, von: 'if (r.abgelehnt.length) return gebliebenZeigen(r.abgelehnt);', zu: '' },
  { name: 'Strich weg: Lesefehler bleibt im Vorrat', teil: 'VE', datei: JS, von: 'if (stueckCache.get(i) === p) stueckCache.delete(i);', zu: '' },
  { name: 'Strich weg: Zug erst im Notstand, wenn der Text da ist', teil: 'VE', datei: JS, von: 'if (zm && !z.ws) {', zu: 'if (false) {' },
  { name: 'Strich weg: Lesen scheitert dauerhaft, nur eine Meldung', teil: 'VE', datei: JS, von: 'if (!zm) {', zu: 'if (true) {' },
  { name: 'Strich weg: Notiztext im Hintergrund nicht gespeichert', teil: 'VE', datei: JS, von: 'if (blatt && blatt.zwischen) blatt.zwischen(); return ruhe();', zu: 'return ruhe();' },
  { name: 'Notiz weg: beim Wechsel des Dokuments wird die letzte Fassung verworfen', teil: 'VE', alt: { __markNotizVerwerfen: true } },
  { name: 'Strich fremd: zweite Farbe verloren', teil: 'VE', alt: { __markFremdEinmal: true } },
  { name: 'Strich löschen wartet und verfällt beim Wechsel', teil: 'VE', datei: JS, von: 'blattZu(); radierenM(her.m, her); entWeg(); };', zu: 'blattZu(); entWeg(); da.then(function () { if (kennung() === her.k) radieren(id); }); };' },
  { name: 'Kontrolle E', teil: 'E', gruen: true },
  { name: 'Entwurf der Notiz gar nicht', teil: 'E', alt: { __markOhneEntwurf: true } },
  { name: 'Entwurf erst nach einer Pause, nie beim Weitertippen', teil: 'E', datei: JS, von: 'Math.max(0, Math.min(500, seit + 2000 - t))', zu: '500' },
  { name: 'Entwurf: jede Pause ein neuer Eintrag', teil: 'E', datei: JS, von: 'if (!e) { e = { k: h.k,', zu: 'if (true) { e = { k: h.k,' },
  { name: 'Entwurf bleibt nach dem Speichern liegen', teil: 'E', alt: { __markEntwurfBleibt: true } },
  { name: 'Entwurf geht, bevor der Schritt im Notstand liegt', teil: 'E', datei: JS, von: 'S.entwurfWeg = Promise.all([S.entwurfWeg].concat(S.schlange.concat(S.laufend).map(function (a) { return a.nr; }))).then(function () { return vergessen([alt]); });', zu: 'S.entwurfWeg = vergessen([alt]);', auch: [['a.nr = Promise.resolve().then(function () {', 'a.nr = new Promise(function (r) { setTimeout(r, 60); }).then(function () {']] },
  { name: 'Entwurf überschreibt eine inzwischen geänderte Notiz', teil: 'E', alt: { __markEntwurfBlind: true } },
  { name: 'Entwurf ohne Markierung fällt still weg', teil: 'E', datei: JS, von: 'if (x.vorher != null && !da) throw', zu: 'if (false) throw' },
  { name: 'Kontrolle B', teil: 'B', gruen: true },
  { name: 'Notizblatt bleibt beim Schmalerwerden stehen (Fassung 8)', teil: 'B', datei: JS, von: "if (!blatt || (blatt.kurz && e.target !== window)) return; blatt.rueckt", zu: 'if (!blatt || !blatt.kurz) return; blatt.rueckt', grund: /Blatt im Sichtbaren/ },
  { name: 'Notizblatt: Tastatur nicht beachtet', teil: 'B', datei: JS, von: 'function sicht() { var v = window.visualViewport;', zu: 'function sicht() { var v = null;', grund: /Tastatur auf: Blatt/ },
  { name: 'Notizblatt: nur auf das Fenster gehört, nicht auf den sichtbaren Teil', teil: 'B', datei: JS, von: "if (window.visualViewport) ['resize', 'scroll']", zu: "if (false) ['resize', 'scroll']", grund: /Tastatur auf: Blatt/ },
  { name: 'Notizblatt: Form des Handys bleibt nach dem Aufklappen', teil: 'B', datei: JS, von: "blatt.classList.toggle('pm-blatt-handy', handy);", zu: "if (handy) blatt.classList.add('pm-blatt-handy');", grund: /ab Werk|Sichtbaren/ },
  { name: 'Notizblatt beim Rücken neu gebaut', teil: 'B', datei: JS, von: 'blatt.rueckt = true; hinweisWeg(); stellen(); };', zu: "blatt.rueckt = true; var tn = blatt.querySelector('textarea'); if (tn) { var vn = tn.value; tn.replaceWith(tn.cloneNode(true)); blatt.querySelector('textarea').value = vn; } stellen(); };", grund: /Feld, Fokus/ },
  { name: 'Ebene der Blätter fest', teil: 'B', datei: CSS, von: 'z-index: var(--pm-ebene, 40);', zu: 'z-index: 40;', grund: /darüber/ },
  { name: 'Kontrolle L', teil: 'L', gruen: true },
  { name: 'Zug ins Leere markiert nur das erste Wort (alter Stand)', teil: 'L', alt: { __markNurErstesWort: true } },
  { name: 'Zug unter den Absatz nimmt den nächsten Absatz mit', teil: 'L', datei: JS, von: 'if (p.y > andere.y ? drueber.length : !drunter.length)', zu: 'if (!drunter.length)' },
  { name: 'Lücke in der Zeile: das nicht erreichte Wort zählt mit', teil: 'L', datei: JS, von: 'return vorwaerts ? links[links.length - 1] : rechts[0];', zu: 'return vorwaerts ? rechts[0] : links[links.length - 1];' },
  { name: 'Zug ganz im Leeren markiert trotzdem', teil: 'L', datei: JS, von: '!(bis && streift(ws, von, bis))', zu: 'false' },
  { name: 'Strich der Notiz läuft durch den Text', teil: 'N', alt: { __markStrichDurch: true } },
  { name: 'Farbe ändern löscht den Notiztext', teil: 'N', datei: JS, von: '{ farbe: f, notiz: tx.value } : { farbe: f }', zu: '{ farbe: f, notiz: tx.value } : { farbe: f, notiz: undefined }' },
  { name: '„1 Markierungen“', teil: 'K', datei: JS, von: "n === 1 ? '1 Markierung entfernt.' :", zu: '' },
  { name: '× im Filter wieder 22 px', teil: 'K', datei: CSS, von: '.wpp-filter [data-filter-zu] {', zu: '.wpp-nichts {' },
  // Zwei Riegel decken einander (Auftragslauf liest nur das offene Dokument, Lesen prüft selbst): beide weg
  { name: 'Lesen ohne offenes Dokument (Konsolenwarnung)', teil: 'K', datei: JS, von: 'if (k == null) { S.marken = []; S.markenK = null; return; }', zu: '', auch: [['if (kennung() === k) await marken();', 'await marken();']] },
  { name: 'offene Notiz geht beim Zurück verloren', teil: 'K', datei: JS, von: "window.addEventListener('popstate', function () { if (blatt) blatt.schliessen(); });", zu: "window.addEventListener('popstate', function () { blattZu(); });" }
];

async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-mark-gp-'));
  for (const e of await readdir(WWW)) if (e !== 'native') await symlink(join(WWW, e), join(ziel, e));
  await mkdir(join(ziel, 'native'));
  for (const e of await readdir(join(WWW, 'native'))) if (e !== f.datei) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
  const s = await readFile(join(WWW, 'native', f.datei), 'utf8'); if (s.split(f.von).length !== 2) throw new Error('toter Anker: ' + f.name);
  let neu = s.replace(f.von, () => f.zu); for (const [von, zu] of f.auch || []) { if (neu.split(von).length !== 2) throw new Error('toter Anker: ' + f.name); neu = neu.replace(von, () => zu); }
  await writeFile(join(ziel, 'native', f.datei), neu); return ziel;
}
const fahren = env => new Promise(r => { let aus = ''; const p = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, 'tools/native/test-markieren-abnahme.mjs')], { env: { ...process.env, FOTOS: '', ...env } }); p.stdout.on('data', d => { aus += d; }); p.stderr.on('data', d => { aus += d; }); p.on('close', (c, sig) => r({ c: c ?? sig ?? 1, aus })); });

const nur = process.env.NUR_FALL || '', offen = FAELLE.filter(f => f.name.includes(nur));
let gefangen = 0, durch = 0, tot = 0;
async function arbeiter() {
  for (let f; (f = offen.shift());) {
    let ziel = null; try { if (f.datei) ziel = await kopie(f); } catch (e) { console.log('TOT  ', e.message); tot++; continue; }
    const { c, aus } = await fahren({ NUR_TEIL: f.teil, MARK_ALT: JSON.stringify(f.alt || {}), ...(ziel ? { WWW: ziel } : {}) });
    const grund = c ? grundVon(aus) : '';
    if (f.gruen) {
      console.log(c ? 'ROT  ' : 'GRÜN ', f.name, c ? '— ' + grund : ''); if (!c) continue; durch++;
      // Eine rote Kontrolle ist nie erwartet: ganzer Grund (jeder rote Fall mit Meldung und Stelle, sonst das Ende der Ausgabe samt stderr)
      const teile = aus.split(/^(?=\s*(?:not )?ok \d)/m).filter(x => /^\s*not ok/.test(x)).map(x => x.split('\n').slice(0, 40).join('\n')); console.log((teile.length ? teile.join('\n') : aus.slice(-4000)).replace(/^/gm, '      | ')); console.log('      | Ende mit', c);
    }
    else if (c && f.grund && !f.grund.test(grund)) { durch++; console.log('FALSCHER GRUND', f.name, '—', grund); }
    else if (c) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', grund); } else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
    if (ziel) await rm(ziel, { recursive: true, force: true });
  }
}
await Promise.all(Array.from({ length: +(process.env.GP_PARALLEL || 3) }, arbeiter));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht (oder Kontrolle rot) · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
