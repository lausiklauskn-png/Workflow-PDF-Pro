// Gegenprobe zu test-stapel-tresor.mjs: jede Sabotage muss die Probe ROT machen, das unveränderte Bündel bleibt grün. Je Fall eine Kopie des Bündels.
// NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Drei Fälle laufen nebeneinander.
import { grundVon } from './gp-grund.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), S = 'native/native-stapel.mjs', V = 'native/native-vault.js', N = 'native/vault-notstand.js', B = 'native/vault-db.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: '', gruen: true },
  { name: 'Stapel liegt trotz Tresor lesbar da', teil: 'A', datei: S, alt: 'return v && v.stapelSiegel ? v.stapelSiegel() : null; };', neu: 'return null; };' },
  { name: 'Titel und Name bleiben offen im Auftrag', teil: 'A', datei: S, alt: "'quelle', 'neuLesen']);", neu: "'quelle', 'neuLesen', 'name', 'briefe']);" },
  { name: 'Notstand der Angaben lesbar', teil: 'A', datei: V, alt: 'WFPVaultNotstand.create(state.id,platz)', neu: 'WFPVaultNotstand.create(state.id)' },
  { name: 'Schnappschuss wird auch gesperrt geschrieben', teil: 'A', datei: V, alt: 'if(!platz)return false;try{const n=JSON.parse(wert)', neu: 'return false;try{const n=JSON.parse(wert)' },
  { name: 'ⓘ sagt weiter, der Stapel liege lesbar da', teil: 'A', datei: V, alt: '!(window.WPPStapelLesbar?.()>0));', neu: 'false);' },
  { name: 'Sperren hält das Lesen nicht an, die Seite gilt als Fehler', teil: 'B', datei: S, alt: 'if (e.zu || istZu()) {', neu: 'if (false) {', auch: [["abbrechen(); await Promise.race([l,", "return; await Promise.race([l,"]] },
  { name: 'Fortsetzen liest von vorn', teil: 'B', datei: S, alt: 'const alt = w.vorher && w.vorher[i - 1];', neu: 'const alt = null;' },
  { name: 'alte lesbare Stapel bleiben lesbar', teil: 'C', datei: S, alt: 'await umstellenWennNoetig(a); if (a.tresorKopie', neu: 'void 0; if (a.tresorKopie' },
  { name: 'Umstellen löscht den alten Stand zuerst', teil: 'C', datei: S, alt: "    if (window.__stapelUmstellen)", neu: "    await tx('dateien', 'readwrite', st => st.delete(id)); if (window.__stapelUmstellen)" },
  { name: 'gelesene Seiten gehen beim Umstellen verloren', teil: 'C', datei: S, alt: "for (const s of seiten) if (!s.geheim) {", neu: "for (const s of []) {" },
  { name: 'fertiger Stapel behält den Dateinamen', teil: 'C', datei: S, alt: "!(versiegelt && k === 'name')", neu: 'true' },
  { name: 'gewählte Datei ohne Kopie im Tresor', teil: 'D', datei: S, alt: 'if (!a.docId || await g.imTresor(a.docId) !== a.quelle) {', neu: 'if (false) {', auch: [["  if (!bytes) { bytes = await S1.datei(id);", "  return; if (!bytes) { bytes = await S1.datei(id);"]] },
  { name: 'Dokument der Bibliothek doppelt im Tresor', teil: 'D', datei: S, alt: 'if (!a.docId || await g.imTresor(a.docId) !== a.quelle) {', neu: 'if (true) {' },
  { name: 'Dokument gelöscht, keine Kopie vorher', teil: 'D', datei: S, alt: 'if (!HAENGT.has(docId)) return null;', neu: 'return null;' },
  { name: 'Kopie bleibt nach dem Verwerfen im Tresor', teil: 'D', datei: S, alt: 'try { await g.kopie.weg(id); }', neu: 'try { await 0; }' },
  { name: 'Kopie scheitert und hält die ganze Ablage an', teil: 'D', datei: V, alt: 'catch(error){fehler=error;}});if(fehler)', neu: 'catch(error){throw error;}});if(fehler)' },
  { name: 'Schlüssel weg: das Original wird nicht geholt', teil: 'E', datei: S, alt: "await retten(a); else {", neu: 'void 0; else {' },
  { name: 'Schlüssel weg, kein Original: verschwindet still', teil: 'E', datei: S, alt: "await S1.vermerk(a.id, { stand: 'verloren' }); return;", neu: "await tx('auftraege', 'readwrite', st => st.delete(a.id)); return;" },
  { name: 'ein beschädigter Stapel hält alle auf', teil: 'E', datei: S, alt: "['OperationError', 'TypeError']", neu: "['OperationError']" },
  { name: 'Schlüssel wird bei offenem Stapel weggeworfen', teil: 'F', datei: S, alt: '.filter(a => a.geheim).length;', neu: '.filter(() => false).length;' },
  { name: 'Schlüssel bleibt für immer', teil: 'F', datei: V, alt: 'let stapel=1;try{if(window.WPPStapelOffen)', neu: 'let stapel=1;try{if(false)' },
  { name: 'Umzug trotz offenem Stapel', teil: 'G', datei: V, alt: "if(!active)return false;let n=1;", neu: 'return false;let n=1;' },
  { name: 'frisch Getipptes wird vor dem Sperren nicht gespeichert', teil: 'H', datei: V, alt: 'await window.WPPStapel?.anhalten?.();await dokSichern();await pause();', neu: 'await window.WPPStapel?.anhalten?.();await pause();' },
  { name: 'Speichern scheitert, der Schnappschuss geht trotzdem weg', teil: 'H', datei: V, alt: "return !!n&&sicher.has(n.id)&&(n.updatedAt||'')<=sicher.get(n.id);", neu: 'return true;' },
  { name: 'alter lesbarer Eintrag wird nicht eingespielt', teil: 'I', datei: N, alt: 'if (!geheim) { aus.push(x); continue; }', neu: 'if (!geheim) continue;' },
  { name: 'Versiegeltes in der Datenbank, die ältere Fassungen lesen', teil: 'A', datei: N, alt: "zu = lager(NAME + 'v');", neu: 'zu = lager(NAME);' },
  { name: 'unlesbarer Eintrag wird nicht genannt', teil: 'I', datei: V, alt: "if(!x.record){verlorenAngaben.push([x.id,x.stempel]);verloren.push(", neu: "if(!x.record){verlorenAngaben.push([x.id,x.stempel]);[].push(" },
  { name: 'liest bei jeder Seite den ganzen Stapel neu', teil: 'J', datei: S, alt: "seiteFertig: async (i, s) => { if", neu: "seiteFertig: async (i, s) => { if (siegel()) { for (let k = 0; k < 8; k++) await S1.datei(a.id); await S1.seiten(a.id); } if" },
  { name: 'hält je Seite eine Kopie der Datei fest', teil: 'J', datei: S, alt: "seiteFertig: async (i, s) => { if", neu: "seiteFertig: async (i, s) => { if (siegel()) (window.__fest ||= []).push((await S1.datei(a.id)).slice()); if" },
  { name: 'Stücke bleiben nach dem Verwerfen liegen', teil: 'D', datei: S, alt: 'if (weg.size) await stueckeTx(', neu: 'if (false) await stueckeTx(' },
  { name: 'Stücke eines abgebrochenen Umstellens bleiben liegen', teil: 'C', datei: S, alt: 'if (!koepfe.has(kopf) && !AM_WERK', neu: 'if (false && !koepfe.has(kopf) && !AM_WERK' },
  { name: 'Kopie im Tresor gilt ohne Vergleich', teil: 'D', datei: V, alt: "if(!await records.gleich(", neu: "if(false&&!await records.gleich(" },
  { name: 'große Datei falsch zusammengesetzt', teil: 'J', datei: S, alt: 'aus.set(s, n); n += s.length; }', neu: 'aus.set(s, i ? n - 1 : n); n += s.length; }' },
  { name: 'Umstellen hält ganze Kopien fest', teil: 'J', datei: S, alt: "  const teile = Math.ceil(bytes.length / STUECK);", neu: "  window.__fest = Array.from({ length: 6 }, () => bytes.slice()); const teile = Math.ceil(bytes.length / STUECK);" },
  { name: 'Umstellen hängt wieder nur am Auftrag', teil: 'K', datei: S, alt: 'if (a.geheim && !await nochLesbar(a.id))', neu: 'if (a.geheim)' },
  { name: 'Leiste wird bei jedem Stand neu gebaut', teil: 'N', datei: S, alt: 'if (el._gleich === gleich && ', neu: 'if (false && ' },
  { name: 'gescheitertes Umstellen wird nicht gesagt', teil: 'K', datei: S, alt: 'if (!e.zu) LESBAR.add(a.id); throw e;', neu: 'throw e;' },
  { name: 'ⓘ sagt „verschlüsselt“, obwohl noch etwas lesbar liegt', teil: 'K', datei: V, alt: '!(window.WPPStapelLesbar?.()>0));', neu: 'true);' },
  { name: 'fehlendes Stück: der Stapel gilt als nicht lesbar', teil: 'L', datei: S, alt: 'const bytes = await dateiVon(a); if (!bytes) { void leiste(); continue; }', neu: 'const bytes = await S1.datei(a.id);' },
  { name: 'fehlendes Stück: Seiten und Einteilung gehen verloren', teil: 'L', datei: S, alt: 'return await dateiHeilen(a) ? S1.datei(a.id) : null;', neu: 'await retten(a); return S1.datei(a.id);' },
  { name: 'Datei und Kopie weg, niemand sagt es', teil: 'L', datei: S, alt: "if (!f) { await S1.vermerk(a.id, { stand: 'verloren' }); return false; }", neu: "if (!f) { await S1.vermerk(a.id, { stand: 'angehalten' }); return false; }" },
  { name: 'vorübergehender Fehler gilt als verlorener Schlüssel', teil: 'M', datei: S, alt: '/VAULT_ZWISCHEN_VERLOREN|VAULT_RECORD_DAMAGED/', neu: '/VAULT_ZWISCHEN_|VAULT_RECORD_DAMAGED/' },
  { name: 'Stapel verschwinden still, solange der Schlüssel fehlt', teil: 'M', datei: S, alt: 'function spaeterMerken() { _spaeter = true;', neu: 'function spaeterMerken() { return; _spaeter = true;' },
  { name: 'Ablage öffnet still ohne das Wartende', teil: 'M', datei: V, alt: 'const da=await notstand.lesen();', neu: 'const da=await notstand.lesen().catch(()=>[]);' },
  { name: 'Hinweis ohne Knopf legt sich über den Dialog', teil: 'M', datei: V, alt: 'langeAus();if(ohne){ungelesen=true;return;}', neu: 'if(ohne){ungelesen=true;return;}', auch: [['if(ohne){ungelesen=true;return;}langeAb();', 'if(ohne){ungelesen=true;return;}']] },
  { name: 'Umzug, obwohl Angaben ungelesen warten', teil: 'M', datei: V, alt: 'if(!ungelesen&&!await stricheWarten())return false;', neu: 'if(!await stricheWarten())return false;' },
  { name: 'Umzug, obwohl Striche ungelesen warten', teil: 'M', datei: V, alt: 'if(!ungelesen&&!await stricheWarten())return false;', neu: 'if(!ungelesen)return false;' },
  { name: 'Ordner wird gewählt, obwohl der Umzug gesperrt ist', teil: 'M', datei: V, alt: "button(actions,'einrichten',async()=>{\n        if(await wechselGesperrt())return;", neu: "button(actions,'einrichten',async()=>{" },
  { name: 'nächste Änderung überschreibt das Wartende', teil: 'M', datei: N, alt: 'if (!gelesen && (await alle(zu))', neu: 'if (false && (await alle(zu))' },
  { name: 'Strich gilt als verloren', teil: 'M', datei: 'native/native-dokument.js', alt: 'if (schluesselSpaeter(x)) throw x;', neu: '' }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-stt-gp-'));
  const echt = new Set(['native', ...(f.datei ? [f.datei.split('/')[0]] : [])]);   // diese Ordner als echte Ordner, sonst schriebe die Sabotage durch den Verweis ins Bündel
  for (const e of await readdir(WWW)) { if (!echt.has(e)) { await symlink(join(WWW, e), join(ziel, e)); continue; }
    await mkdir(join(ziel, e)); for (const x of await readdir(join(WWW, e))) if (e + '/' + x !== f.datei) await symlink(join(WWW, e, x), join(ziel, e, x)); }
  if (f.datei) { const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('Anker ' + (s.split(f.alt).length - 1) + '-mal'); await mkdir(dirname(join(ziel, f.datei)), { recursive: true }); let neu = s.replace(f.alt, () => f.neu); for (const [a, n] of f.auch || []) { if (neu.split(a).length !== 2) throw new Error('zweiter Anker ' + (neu.split(a).length - 1) + '-mal'); neu = neu.replace(a, () => n); } await writeFile(join(ziel, f.datei), neu); }
  return ziel;
}
const fahren = (ziel, teil) => new Promise(r => { let stdout = ''; const p = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-stapel-tresor.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: teil }, timeout: 300000 }); p.stdout.on('data', d => stdout += d); p.stderr.on('data', d => stdout += d); p.on('close', status => r({ status, stdout, stderr: '' })); });
const nur = process.env.NUR_FALL || '', liste = FAELLE.filter(f => !nur || f.name.includes(nur)); let gefangen = 0, durch = 0, tot = 0;
async function reihe() {
  for (let f; (f = liste.shift());) {
    let ziel; try { ziel = await kopie(f); } catch (e) { tot++; console.log('TOT  ', f.name, '—', e.message); continue; }
    const r = await fahren(ziel, f.teil), rot = r.status !== 0; await rm(ziel, { recursive: true, force: true });
    if (f.gruen) { if (rot) durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', f.name, rot ? '— ' + grundVon(r) : ''); }
    else if (rot) { gefangen++; console.log('ROT  ', f.name, '— gefangen:', String(grundVon(r)).slice(0, 140)); }
    else { durch++; console.log('GRÜN ', f.name, '— DURCHGERUTSCHT'); }
  }
}
await Promise.all([reihe(), reihe(), reihe()]);
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`); process.exit(durch || tot ? 1 : 0);
