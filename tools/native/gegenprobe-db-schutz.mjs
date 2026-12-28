// Gegenprobe zu tools/native/test-db-schutz.mjs: ohne einen der Riegel (Kern DB.aendern, WPPDocAendern je Stelle der Hülle, Tor und Tresor) muss die Probe ROT werden, und zwar aus dem
// genannten Grund (soll). Kontrolle: das unveränderte Bündel ist grün. NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), K = 'assets/db.js', O = 'native/native-ocr.js', D = 'native/native-dokument.js', M = 'native/pro-markieren.js', S = 'native/native-stapel.mjs', V = 'native/vault-db.js', G = 'native/vault-gate.js', NV = 'native/native-vault.js', N = 'native/vault-notstand.js', ALLE4 = 'umbenennen, einordnen, feldwert, loeschen';
/* Seit Kern 1.2.8 hält auch der Kern Getipptes selbst (nachtragen, tippZurueck; ohne DB.aendern wartet der Editor auf dbRuhe): zeigen, was die Hülle leistet, lässt sich nur ohne beide Riegel */
const APP = 'assets/app.js', NACHTRAGEN = { datei: APP, alt: 'const dazu = vor && S.doc === vor && nachtragen(d, vor, stand);', neu: 'const dazu = false;' },
  TIPPZURUECK = { datei: APP, alt: '  function tippZurueck(t) {\n', neu: '  function tippZurueck(t) {\n    return;\n' };
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDFGHIJKL', gruen: true },
  { name: 'Kontrolle M: unverändert grün', teil: 'M', gruen: true },
  { name: 'Kontrolle N: unverändert grün', teil: 'N', gruen: true },
  { name: 'Striche: Entwurf beim Tippen im Klartext, obwohl ein Tresor da ist', teil: 'N', datei: 'native/native-dokument.js', alt: "if (!x.geheim) return Object.assign(da, { op: e.op });", neu: "return Object.assign(da, { op: e.op });", soll: ['nie Klartext'] },
  { name: 'Striche: Notiz-Entwurf bleibt nach Speichern und Sperren im App-Speicher', teil: 'N', datei: 'native/pro-markieren.js', alt: '.then(function () { return vergessen([alt]); });', neu: ';', soll: ['nach dem Speichern weg'] },
  { name: 'Striche: Sperren wartet nicht auf das Entfernen des Entwurfs', teil: 'N', datei: 'native/pro-markieren.js', alt: 'aendernUI(id, { notiz: vorher }, her); } entWeg(); };', neu: 'aendernUI(id, { notiz: vorher }, her); } };', soll: ['beim Sperren weg'] },
  { name: 'Sperren wartet nicht auf die Striche', teil: 'M', datei: 'native/native-vault.js', alt: 'async function pause(){await stricheZuerst();', neu: 'async function pause(){', soll: ['vor dem Sperren in der Datei'] },
  { name: 'Striche: Ablage verbindet sich beim Nachtragen neu, Kennung leer', teil: 'M', datei: 'native/native-dokument.js', alt: 'while (zu()) await new Promise(function (r) { setTimeout(r, 200); }); var hier = ablage();', neu: "var vv = window.WFPNativeVault, aa = vv && vv.aktiv && vv.aktiv(), hier = aa ? aa.id : '';", soll: ['die fremde Ablage bleibt liegen'] },
  // „ohne auf die offene Ablage zu warten“ entfällt: lesen() wartet seit dem Neuverbinden-Fund selbst darauf (Fall darüber)
  { name: 'Kern ohne DB.aendern (liest und schreibt getrennt): alle vier Änderungen verloren', teil: 'B', datei: K, alt: "  const DB = {\n    aendern,", neu: "  const DB = {", dazu: [{ datei: K, alt: "const dbRuhe = () => (_offen ? _rueckfall : null);", neu: "const dbRuhe = () => null;" },
    // Seit Kern 1.2.23 steht ohne „aendern“ auch das Speichern des Editors in der Reihe der Änderungen (dbSchreiben): diese Reihe gehört zur Absicherung und fällt hier mit weg
    { datei: K, alt: "function dbSchreiben(db, store, satz) {\n    if (typeof db.aendern === 'function') return db.put(store, satz);", neu: "function dbSchreiben(db, store, satz) {\n    return db.put(store, satz);" }], soll: ['Browser', 'Demo'].map(o => `${o}: verloren gegangen: ${ALLE4}`) },
  { name: 'Kern: gelöschtes Dokument wird wieder angelegt', teil: 'D', datei: K, alt: "const d = r.result; if (!d) return;", neu: "const d = r.result || { id };", soll: ['Browser', 'Demo'] },
  { name: 'Hülle schreibt den ganzen Datensatz, den sie vorher gelesen hat', teil: 'CI', datei: O, alt: "var r = await window.WFP.dbAendern(window.WFP.DB, 'docs', id, function (x) { fn(x); });", neu: "var ganz = JSON.stringify(await window.WFP.DB.get('docs', id) || {}), r = await window.WFP.dbAendern(window.WFP.DB, 'docs', id, function (x) { Object.assign(x, JSON.parse(ganz)); fn(x); });", soll: ['Browser', 'Tresor', 'Demo'].flatMap(o => [`${o}: Textschicht nimmt den Ordner nicht zurück`, `${o}: Datei ablegen`]) },
  { name: 'Hülle ändert nur die Datenbank, nicht den Speicher', teil: 'C', datei: O, alt: "var e = eintrag(); if (e && e !== S.doc) fn(e);", neu: "var e = eintrag();", soll: ['Vermerk auch in der Liste'] },
  { name: 'Datei ablegen (Markieren, Textschicht) schreibt ganz', teil: 'I', datei: D, alt: "await window.WPPDocAendern(offen() ? s.doc.id : d.id, function (x) { x.updatedAt = wann; });", neu: "var ganz = JSON.stringify(await DB.get('docs', d.id)); await window.WPPDocAendern(d.id, function (x) { Object.assign(x, JSON.parse(ganz), { updatedAt: wann }); });", soll: ['Browser: Datei ablegen', 'Tresor: Datei ablegen', 'Demo: Datei ablegen'] },
  { name: 'Seiten ordnen/drehen schreibt ganz', teil: 'I', datei: D, alt: "var r = await window.WPPDocAendern(d.id, function (x) {", neu: "var ganz = JSON.stringify(await window.WFP.DB.get('docs', d.id)); var r = await window.WPPDocAendern(d.id, function (x) { if (x !== offen) Object.assign(x, JSON.parse(ganz));", soll: ['Browser: Seiten', 'Tresor: Seiten', 'Demo: Seiten'] },
  { name: 'Markieren im geschlossenen Dokument schreibt ganz', teil: 'I', datei: M, alt: "await window.WPPDocAendern(k, function (x) { x.updatedAt = wann; });", neu: "{ var ganz = JSON.stringify(await DB.get('docs', k)); await window.WPPDocAendern(k, function (x) { Object.assign(x, JSON.parse(ganz), { updatedAt: wann }); }); }", soll: ['Browser: Markieren nach dem Schließen', 'Tresor: Markieren nach dem Schließen', 'Demo: Markieren nach dem Schließen'] },
  { name: '„Stapel prüfen“ schreibt das Original ganz', teil: 'I', datei: S, alt: "await window.WPPDocAendern(a.docId, x => { x.folderId = o.id;", neu: "const ganz = JSON.stringify(d); await window.WPPDocAendern(a.docId, x => { Object.assign(x, JSON.parse(ganz)); x.folderId = o.id;", soll: ['Browser: Stapel, Original', 'Tresor: Stapel, Original', 'Demo: Stapel, Original'] },
  { name: '„Stapel prüfen“, Zurückholen schreibt ganz', teil: 'I', datei: S, alt: "if (a.docId) await window.WPPDocAendern(a.docId, x => {", neu: "const ganz = JSON.stringify(a.docId ? await DB().get('docs', a.docId) : null); if (a.docId) await window.WPPDocAendern(a.docId, x => { Object.assign(x, JSON.parse(ganz));", soll: ['Browser: Stapel, Zurückholen', 'Tresor: Stapel, Zurückholen', 'Demo: Stapel, Zurückholen'] },
  { name: 'Seiten: Felder als Kopie umgelegt (weiter Getipptes landet im alten Feld)', teil: 'H', datei: D, alt: "if (offen) offen.fields = umlegen(offen.fields || []);", neu: "if (offen) offen.fields = umlegen(k(offen.fields || []));", soll: ['Browser, ordnen: ohne Fokus geschrieben'] },
  { name: 'Rückgängig der Seiten legt neue Felder an', teil: 'H', datei: D, alt: "if (!f) return n; var getippt", neu: "return n; var getippt", soll: ['Browser, rueckgaengig: ohne Fokus geschrieben'] },
  { name: 'Neu öffnen trägt weiter Getipptes nicht nach', teil: 'H', datei: O, alt: "if (!alt || !neu || neu === alt", neu: "if (true || !alt || !neu || neu === alt", dazu: [NACHTRAGEN], soll: ['ohne Fokus geschrieben'] },
  { name: 'Stand für Rückgängig vor den wartenden Strichen festgehalten', teil: 'J', datei: D, alt: "var vorher = alt('standVorDerFolge') ? await standSichern() : null", neu: "var vorher = await standSichern()", soll: ['Browser: alle Striche nach dem Rückgängig', 'Tresor: alle Striche nach dem Rückgängig'] },
  { name: 'Seiten ordnen wartet nicht auf angenommene Striche', teil: 'J', datei: D, alt: "&& !alt('standVorDerFolge')) await marker.ruhe();", neu: "&& false) await marker.ruhe();", soll: ['alle Striche nach dem Ordnen'] },
  { name: 'Cursor geht beim Neuöffnen verloren', teil: 'H', datei: O, alt: "if (i) { i.focus({ preventScroll: true }); stelleSetzen(i, st); }\n      if (B.el)", neu: "if (B.el)", soll: ['getippten Zeichen'] },
  { name: 'Weitertippen ohne Brücke und Wache: Tasten gehen ins Leere', teil: 'H', datei: O, alt: "var bruecke = null, FELDER", neu: "window.__ohneBruecke = window.__ohneWache = true; var bruecke = null, FELDER", dazu: [NACHTRAGEN, TIPPZURUECK], soll: ['getippten Zeichen'] },
  { name: 'Tresor: ändern = lesen und schreiben getrennt', teil: 'D', datei: G, alt: "if (method === 'aendern' && typeof target.aendern !== 'function')", neu: "if (method === 'aendern')", soll: ['Tresor'] },
  { name: 'Tresor: ein Wurf in fn sperrt die Ablage', teil: 'D', datei: G, alt: "try { return fn(d); } catch (error) { wurf = { error }; return false; }", neu: "return fn(d);", soll: ['VAULT_RECOVERY_REQUIRED'] },
  { name: 'Tresor: gelöschtes Dokument wird wieder angelegt', teil: 'BD', datei: V, alt: "if (!jetzt) return null; const d = structuredClone(jetzt);", neu: "const d = structuredClone(jetzt || { id });", soll: ['Tresor: verloren gegangen: loeschen'] },
  { name: 'Tresor: was während des Lesens dazukommt, wird übersehen', teil: 'D', datei: V, alt: "if (offen.has(id)) return eintragen(offen.get(id));\n            const n = zaehler.get(id), jetzt = await (fremd ? journal.read(() => local.get('docs', id)) : docJetzt(id));\n            if (zaehler.get(id) === n) return eintragen(jetzt);", neu: "const jetzt = await (fremd ? journal.read(() => local.get('docs', id)) : docJetzt(id)); return eintragen(jetzt);", soll: ['mitten'] },
  { name: 'Tresor: Lesen, das vor dem Sichern anstand, sieht den alten Stand', teil: 'D', datei: V, alt: "nahe = id => offen.get(id) || unterwegs.get(id);", neu: "nahe = id => offen.get(id);", soll: ['liest'] },
  { name: 'Tresor: Sichern wartet nicht auf laufendes Ändern', teil: 'D', datei: V, alt: 'if (wartend) return wartend.then(schreibeJetzt);', neu: '', soll: ['Hintergrund'] },
  { name: 'Tresor: im Hintergrund wird weiter gesammelt', teil: 'K', datei: NV, alt: "sofort:()=>document.visibilityState==='hidden'||verlaesst,", neu: "", dazu: [{ datei: NV, alt: "lauf===hintenLauf&&gebunden", neu: "lauf<0&&gebunden" }], soll: ['Hintergrund 0 ms nach dem letzten Zeichen: steht im Tresor'] },
  { name: 'Tresor: kein Notstand', teil: 'K', datei: NV, alt: "notstand,sicher:sicherMerken,abdruck:WFPVaultMigration.hash,fehler:", neu: "notstand:null,fehler:", soll: ['langsamer Tresor: beim Start in den Tresor nachgetragen'] },
  { name: 'Tresor: Notstand wird nicht eingespielt', teil: 'K', datei: NV, alt: "await notstandEinspielen(notstand);", neu: "", soll: ['Notstand aufgeräumt'] },
  { name: 'Tresor: Notstand wird nicht aufgeräumt', teil: 'K', datei: V, alt: "notstand.weg(gehen.map(x => [x.id, stempel.get(x)]))", neu: "null", soll: ['nachgetragen und aufgeräumt'] },
  { name: 'Tresor: Notstand überschreibt einen anderen Stand im Tresor', teil: 'K', datei: NV, alt: "if(basis.includes(wert)){", neu: "if(true){", soll: ['der andere Stand im Tresor bleibt'] },
  { name: 'Tresor: abweichender Notstand wird verworfen statt Kopie', teil: 'K', datei: NV, alt: "if(!await original.get('docs',id)){", neu: "if(false){", soll: ['der eigene Stand liegt als Kopie daneben'] },
  { name: 'Tresor: im Tresor Gelöschtes wird wieder angelegt', teil: 'K', datei: NV, alt: ":!basis.includes(null)||!(await original.get('files',x.id));\n      if(steht){weg.push([x.id,x.stempel]);continue;}                 // schon geschrieben bzw. im Tresor gelöscht\n      if(basis.includes(wert)){", neu: ":!(await original.get('files',x.id));\n      if(steht){weg.push([x.id,x.stempel]);continue;}                 // schon geschrieben bzw. im Tresor gelöscht\n      if(!jetzt||basis.includes(wert)){", soll: ['Gelöschtes kommt nicht wieder'] },
  { name: 'Tresor: hier Gelöschtes bleibt im Notstand', teil: 'K', datei: V, alt: "if (notstand) void derReihe(() => notstand.weg([[id, null]])).catch(() => {}); }", neu: "}", soll: ['Gelöschtes kommt nicht wieder'] },
  { name: 'Tresor: Notstand einer anderen Ablage wird eingespielt', teil: 'K', datei: N, alt: "aus(r.result.filter(x => x.vaultId === vaultId));", neu: "aus(r.result);", soll: ['nach dem Entsperren eingespielt'] },
  { name: 'Tresor: „fertig“, während noch geschrieben wird', teil: 'L', datei: V, alt: "return laufend || Promise.resolve();", neu: "return Promise.resolve();", soll: ['das zweite Sichern wartet auf das laufende'] },
  { name: 'Tresor: misslungenes Schreiben heißt trotzdem fertig', teil: 'L', datei: V, alt: "laufend = fertig; fertig.then(", neu: "laufend = fertig.catch(() => {}); fertig.then(", soll: ['misslungenes Schreiben wird nicht als fertig gemeldet'] },
  { name: 'Tresor: vor dem Sperren und Wechseln nur einmal geschrieben', teil: 'L', datei: NV, alt: "await gate.pause();await alles();}", neu: "await gate.pause();}", soll: ['Sperren: vorher alles geschrieben'] },
  { name: 'Tresor: jede Speicherung sofort verschlüsselt geschrieben', teil: 'K', datei: NV, alt: "document.visibilityState==='hidden'||verlaesst", neu: "true", soll: ['nichts wird je Taste in den Tresor geschrieben'] },
];
/* Bündel nur mit den Sabotagen des Falls; alles andere sind Verweise */
async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-db-gp-')), stellen = fall.datei ? [fall, ...(fall.dazu || [])] : [];
  const namen = new Map(); for (const { datei } of stellen) { const [o, n] = datei.split('/'); namen.set(o, (namen.get(o) || new Set()).add(n)); }
  for (const e of await readdir(WWW)) if (!namen.has(e)) await symlink(join(WWW, e), join(ziel, e));
  for (const [ordner, geaendert] of namen) { await mkdir(join(ziel, ordner)); for (const e of await readdir(join(WWW, ordner))) if (!geaendert.has(e)) await symlink(join(WWW, ordner, e), join(ziel, ordner, e)); }
  const inhalt = new Map();
  for (const { datei, alt, neu } of stellen) { const s = inhalt.get(datei) || await readFile(join(WWW, datei), 'utf8'); if (s.split(alt).length !== 2) throw new Error('toter Anker: ' + fall.name + ' (' + datei + ')'); inhalt.set(datei, s.replace(alt, () => neu)); }
  for (const [datei, s] of inhalt) await writeFile(join(ziel, datei), s);
  return ziel;
}
const nur = process.env.NUR_FALL || '';
let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel;
  try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-db-schutz.mjs')], { env: { ...process.env, WWW: ziel, TEIL: fall.teil }, encoding: 'utf8', timeout: 900000 });
  const aus = (r.stdout || '') + (r.stderr || ''), rot = r.status !== 0, fehlt = (fall.soll || []).filter(x => !aus.includes(x));
  const zeit = rot && /^ZEIT/.test(grundVon(r)) ? 'ZEIT ' : '', gruende = zeit + [...aus.matchAll(/error: [|'-]*\s*([^\n]*)/g)].map(x => x[1]).filter(x => !/subtests? failed/.test(x)).join(' · ').slice(0, 420) || (rot ? aus.trim().split('\n').slice(-3).join(' | ') : '');
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + gruende : ''); if (rot) durch++; }
  else if (rot && !fehlt.length) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', gruende); }
  else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— FALSCHER GRUND, erwartet: ' + fehlt.join(' · ') + ' — bekommen: ' + gruende : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
