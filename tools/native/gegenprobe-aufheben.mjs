// Gegenprobe zu test-aufheben.mjs: jede Sabotage muss den genannten Teil aus dem genannten Grund rot machen, die Kontrolle bleibt je Teil grün
// (eigener Lauf, eigene Frist). Sabotage = Schalter (window.__aufhebenAlt) oder eine Ersetzung in einer Kopie des Bündels. NUR_FALL="…".
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { cp, rm, readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
const A = 'native/native-aufheben.js', CSS = 'native/native-einstellungen.css';
const FAELLE = [
  { name: 'Überholtes bleibt liegen (Stand 1.0.33)', teil: 'A', datei: A, alt: 'setTimeout(() => anstellen(zu), 3000);', neu: '', grund: /kein Versuch/ },
  { name: 'brauchbare Fassung geht mit', teil: 'A', schalter: { brauchbarWeg: true }, grund: /brauchbar/ },
  { name: 'trotz Original vor „Text ändern“ entfernt', teil: 'A', schalter: { textEgal: true }, grund: /'text'/ },
  { name: 'Vermerk am Dokument bleibt stehen', teil: 'A', datei: A, alt: "x.wppOcr = Object.assign({}, x.wppOcr, { vorOcr: false });", neu: ';', grund: /ihr Vermerk weg/ },
  { name: 'entfernt, obwohl noch zurückgenommen werden kann', teil: 'B', schalter: { schritteEgal: true }, grund: /'schritte'/ },
  { name: 'nach dem nächsten Start vergessen', teil: 'B', datei: A, alt: 'setTimeout(() => zettel().forEach(anstellen), window.__aufhebenStart || 20000);', neu: '', grund: /kein Versuch/ },
  { name: 'vor dem Löschen nicht noch einmal geprüft', teil: 'C', schalter: { einmalGeprueft: true }, grund: /gerade geöffnet/ },
  { name: 'Änderung im letzten Augenblick nicht erkannt', teil: 'C', datei: A, alt: "if (noch.da !== erst.da) return 'geaendert';", neu: '', grund: /gerade geändert/ },
  { name: 'unlesbare Datei egal', teil: 'C', schalter: { heilEgal: true }, grund: /Datei unlesbar/ },
  { name: 'Seitenzahl nicht geprüft', teil: 'C', datei: A, alt: 'if (pdf.numPages !== seiten) return false; for (let i = 1; i <= seiten; i++)', neu: 'for (let i = 1; i <= pdf.numPages; i++)', grund: /Seite fehlt/ },
  { name: 'läuft neben der Sicherung', teil: 'C', datei: A, alt: "if (!ruhig()) return { grund: 'laeuft' };", neu: '', grund: /während einer Sicherung/ },
  { name: 'Abbrechen entfernt trotzdem', teil: 'D', datei: A, alt: "d.addEventListener('cancel', (e) => { e.preventDefault(); zu(null); });", neu: "d.addEventListener('cancel', (e) => { e.preventDefault(); zu(liste.map((x) => x.schluessel)); });", grund: /Abbrechen: alles bleibt|Esc/ },
  { name: 'nicht gewählte gehen mit', teil: 'D', datei: A, alt: 'zu(felder.filter((f) => f.checked).map((f) => f.value))', neu: 'zu(felder.map((f) => f.value))', grund: /das andere bleibt/ },
  { name: '„Original zurück“ wird weiter angeboten (Datei bleibt)', teil: 'D', datei: A, alt: "await DB().del('files', k);", neu: '', grund: /nur das Original/ },
  { name: 'Reste gehen von selbst', teil: 'E', datei: A, alt: "setTimeout(() => zettel().forEach(anstellen), window.__aufhebenStart || 20000);", neu: "setTimeout(async () => { const u = await uebersicht(); await resteEntfernen(u.reste.map((r) => r.schluessel)); }, 1500);", grund: /von selbst geht nichts/ },
  { name: 'angefangene Übernahme zählt als Rest', teil: 'E', schalter: { uebernahmeEgal: true }, grund: /Reste ohne Dokument/ },
  { name: 'Datei ohne Dokument zählt als Rest', teil: 'E', datei: A, alt: 'else if (!keys.includes(m[1])) reste.push', neu: 'else reste.push', grund: /Reste ohne Dokument/ },
  { name: 'Reste während einer Sicherung entfernt', teil: 'E', schalter: { laufEgal: true }, grund: /während einer Sicherung nichts entfernt/ },
  { name: 'beim Entfernen nicht noch einmal gezählt', teil: 'E', datei: A, alt: '&& !docs.has(m[1]) && !keys.has(m[1]); })', neu: '; })', grund: /beim Entfernen noch einer ist/ },
  { name: 'Foto vor der Prüfung zählt mit', teil: 'G', datei: A, alt: "(ein && !(d && d.pruefung) && !/\\.json$/i.test(f.name || ''))", neu: 'false', grund: /Aufgehobene Originale/ },
  { name: 'nicht gewählte Urfassung geht mit', teil: 'G', datei: A, alt: 'zu(felder.filter((f) => f.checked).map((f) => f.value))', neu: 'zu(felder.map((f) => f.value))', grund: /nur die gewählte Urfassung/ },
  { name: 'Knöpfe der Frage zu niedrig', teil: 'F', datei: CSS, alt: 'gap: .5rem; min-height: 1.75rem; font-size: .8125rem; cursor: pointer; }', neu: 'gap: .5rem; font-size: .75rem; cursor: pointer; } .wpp-aufheben-liste input { height: .75rem !important; }', grund: /Frage:/ },
  { name: 'langer Name sprengt die Frage', teil: 'F', datei: CSS, alt: '.wpp-aufheben-liste span { flex: 1 1 auto; min-width: 0; overflow: hidden;', neu: '.wpp-aufheben-liste span { flex: 1 0 auto;', grund: /Frage:/ },
  { name: 'nur Deutsch', teil: 'F', datei: A, alt: "['de', 'en', 'ru', 'ar'].indexOf((document.documentElement.lang || 'de').slice(0, 2))", neu: '0', grund: /eigener Wortlaut/ }
];
FAELLE.unshift(...[...new Set(FAELLE.map((f) => f.teil))].map((k) => ({ name: 'Kontrolle ' + k, teil: k, gruen: true })));
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const f of FAELLE.filter((x) => !nur || x.name.includes(nur))) {
  let ziel = join(root, 'www');
  if (f.datei) { const s = await readFile(join(ziel, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) { console.log('TOT   ' + f.name); tot++; continue; } if (process.env.NUR_ANKER) continue; const o = await mkdtemp(join(tmpdir(), 'wpp-auf-')); await cp(ziel, o, { recursive: true }); await writeFile(join(o, f.datei), s.replace(f.alt, () => f.neu)); ziel = o; } else if (process.env.NUR_ANKER) continue;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, 'tools/native/test-aufheben.mjs')], { env: { ...process.env, WWW: ziel, NUR_TEIL: f.teil, FOTOS: '', AUF_ALT: JSON.stringify(f.schalter || {}) }, encoding: 'utf8', timeout: 400000, maxBuffer: 1 << 26 });
  const rot = r.status !== 0, grund = rot ? grundVon(r, 400) : '';
  if (f.gruen) { console.log((rot ? 'ROT   ' : 'GRÜN  ') + f.name + (rot ? ' — ' + grund : '')); if (rot) durch++; } else if (!rot) { durch++; console.log('DURCHGERUTSCHT ' + f.name); } else if (!f.grund.test(grund)) { durch++; console.log('FALSCHER GRUND ' + f.name + ' — ' + grund); } else { gefangen++; console.log('gefangen ' + f.name + ' — ' + grund.slice(0, 200)); }
  if (ziel !== join(root, 'www')) await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
