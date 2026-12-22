// Gegenprobe zu tools/native/test-tresor-schneller.mjs: mit je einer Sabotage muss die Probe ROT werden, aus dem genannten Grund (soll).
// Kontrolle: das unveränderte Bündel ist grün. NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), NV = 'native/native-vault.js', Z = 'native/vault-zwischen.js', DB = 'native/vault-db.js', D = 'native/native-dokument.js', G = 'native/vault-gate.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGHIJKLMNOP', gruen: true },
  { name: 'Alter Stand: jede Datei gleich in den Tresor', teil: 'A', datei: NV, alt: "const platzFuer=state=>typeof api.zwischenSchluessel==='function'", neu: "const platzFuer=state=>false&&typeof api.zwischenSchluessel==='function'", soll: ['kein einziger Ruf an die Ablage'] },
  { name: 'Vorab-Lesen der ganzen Datei', teil: 'A', datei: G, alt: "then(stand => { if (stand) MARKEN.set(bytes, stand); });", neu: "then(() => {});", soll: ['kein einziger Ruf an die Ablage'] },
  { name: 'Zwischenplatz unverschlüsselt', teil: 'A', datei: Z, alt: "daten: await g.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, await zumSchreiben(), klar) };", neu: "daten: (await zumSchreiben(), klar) };", soll: ['nicht lesbar'] },
  { name: 'Keine Höchstzeit bei Dauerbetrieb', teil: 'B', datei: DB, alt: 'Math.min(sammeln.ruheMs || 10000, seit + (sammeln.hoechstensMs || 60000) - jetzt)', neu: '(sammeln.ruheMs || 10000)', soll: ['Höchstzeit'] },
  { name: 'Nach einem Absturz nicht eingespielt', teil: 'C', datei: NV, alt: '    if(platz)await zwischenEinspielen();\n', neu: '', soll: ['beide Striche wieder da'] },
  { name: 'Neuerer Stand im Tresor wird überschrieben', teil: 'C', datei: NV, alt: 'if(basis.includes(ref)){await gebunden.dateiMitText', neu: 'if(true){await gebunden.dateiMitText', soll: ['nicht gesicherter Stand'] },
  { name: 'Eigener Stand ohne Kopie verworfen', teil: 'C', datei: NV, alt: "if(doc&&!await original.get('docs',id)){\n        for", neu: "if(false){\n        for", soll: ['nicht gesicherter Stand'] },
  { name: 'Zwischenplatz gelöscht, bevor es bestätigt ist', teil: 'D', datei: DB, alt: '      const r = journal.mutate(async () => [', neu: '      if (dateien.length) await0(platz.weg(dateien.map(x => [x.id, x.stempel])));\n      function await0(p) { void p; }\n      const r = journal.mutate(async () => [', soll: ['bleibt der Zwischenplatz gültig'] },
  { name: 'Hintergrund: „versucht“ gilt als geschrieben', teil: 'E', datei: DB, alt: '      const r = journal.mutate(async () => [', neu: '      if (dateien.length) await0(platz.weg(dateien.map(x => [x.id, x.stempel])));\n      function await0(p) { void p; }\n      const r = journal.mutate(async () => [', soll: ['zählt nicht'] },
  { name: 'Schlüssel bleibt nach dem Leeren liegen', teil: 'E', datei: NV, alt: '.then(()=>gebunden.aufraeumen(stricheOffen)).catch', neu: '.catch', soll: ['Schlüssel weggeworfen'] },
  { name: 'Sperren: Schlüssel bleibt', teil: 'F', datei: NV, alt: 'await gebunden?.aufraeumen(stricheOffen).catch(()=>{});await api.lock();', neu: 'await api.lock();', soll: ['true !== false'] },
  { name: 'Sperren: nicht gesagt, was wartet', teil: 'F', datei: NV, alt: "text.after(p);}).catch(()=>{});", neu: "}).catch(()=>{});", soll: ['nativeWartetNoch'] },
  { name: 'Ablagewechsel trotz ungespeicherter Änderung', teil: 'G', datei: NV, alt: "if(gate.fault)throw Error('VAULT_WRITE_UNCONFIRMED');}catch{throw Error('VAULT_WECHSEL_ERST');}}", neu: "}catch{/* egal */}}", soll: ['Erst muss alles gespeichert sein'] },
  { name: 'Alte Ablage behält ihren Schlüssel', teil: 'G', datei: NV, alt: '        await alt?.aufraeumen(stricheOffen).catch(()=>{});', neu: '', soll: ['true !== false'] },
  { name: 'Zwischenplatz voll: gilt trotzdem als gesichert', teil: 'H', datei: DB, alt: '        if (!await gemerkt) await schreibeJetzt();', neu: '        await gemerkt;', soll: ['aufgelöst erst, wenn es im Tresor steht'] },
  { name: 'Wenig Speicher: trotzdem gesammelt', teil: 'H', datei: DB, alt: ' && !await sammeln.knapp();', neu: ';', soll: ['unter 2 GB frei'] },
  { name: 'Schlüssel verloren: still gelöscht', teil: 'I', datei: NV, alt: "verloren.push({id:x.id,name:doc?.name||x.id,zeit:x.zeit});continue;", neu: "weg.push([x.id,x.stempel]);continue;", soll: ['nativeVerloren'] },
  { name: 'Schlüssel verloren: ungefragt durch neuen ersetzt', teil: 'I', datei: Z, alt: "if (!unlesbar(error) || (await wartend()).length) throw error;", neu: "if (!unlesbar(error)) throw error;", soll: ['Schlüssel ungefragt ersetzt'] },
  { name: 'App liest den alten Stand', teil: 'J', datei: DB, alt: '        if (platz && dSicht[store] && dNahe(id)) return dSicht[store](dNahe(id));\n', neu: '', auch: [['!fremd && platz && dSicht[store] && dNahe(id) ?', 'false ?']], soll: ['eins'] },
  { name: 'Veraltete Vektoren gelten weiter', teil: 'J', datei: DB, alt: "          if (store === 'vektoren') return list.filter(r => !dNahe(vektorVon(r.id)));\n", neu: '', soll: ['vek'] },
  { name: 'Löschen lässt den Zwischenstand liegen', teil: 'J', datei: DB, alt: "void derReihe(() => platz.weg([[id, null]])).catch(() => {}); } if (store === 'docs')", neu: "} if (store === 'docs')", soll: ['Zwischenplatz wird nicht leer'] },
  { name: 'Mehrere Stände je Dokument (gelöschte Seiten bleiben)', teil: 'K', datei: Z, alt: 's.put({ key: key(id), vaultId, id, stempel,', neu: "s.put({ key: key(id) + '|' + stempel, vaultId, id, stempel,", soll: ['Zwischenplatz wird nicht leer'] },
  { name: 'Striche im Klartext', teil: 'L', datei: D, alt: 'var g = siegel(); return g ? g.merken(', neu: 'var g = null; return g ? g.merken(', soll: ['versiegelt'] },
  { name: 'Geänderte PDF lesbar auf der Platte', teil: 'M', datei: Z, alt: "s.put({ key: key(id), vaultId, id, stempel, basis, zeit: Date.now(), ...x });", neu: "s.put({ key: key(id), vaultId, id, stempel, basis, zeit: Date.now(), ...x, klar: inhalt.bytes });", soll: ['nirgends lesbar'] },
  { name: 'Nicht lesbare Datei hält die Ablage zu', teil: 'N', datei: NV, alt: '}catch{/* nicht zu lesen: Seitenliste', neu: '}catch(e){throw e;/* nicht zu lesen: Seitenliste', soll: ['Timeout'] },
  { name: 'Strich wartet auf den Tresor', teil: 'O', datei: DB, alt: 'standVon: id => !fremd && dNahe(id) ?', neu: 'standVon: id => false ?', soll: ['obwohl der Tresor noch am ersten schreibt'] },
  { name: 'Lesen überholt ein anderes Schreiben', teil: 'O', datei: DB, alt: 'fremd++; const r = journal.mutate(build), da = () => { fremd--; };', neu: 'const r = journal.mutate(build), da = () => {};', soll: ['gilt dessen Stand'] },
  { name: 'Schlüssel weg: Strich still gelöscht', teil: 'P', datei: D, alt: 'concat(stricheNotstand && stricheNotstand.unlesbar || [])', neu: 'concat([])', soll: ['wppGeblieben'] },
  { name: 'Versiegelte Striche überleben ihr Dokument', teil: 'P', datei: D, alt: 'if (c.value.k === k) c.delete();', neu: '', soll: ['mit dem Dokument weg'] },
  { name: 'Falsches Passwort: Wartendes gelöscht', teil: 'F', datei: NV, alt: 'const answer=await api.unlock({location:wanted.location,language:language()});', neu: 'const answer=await api.unlock({location:wanted.location,language:language()}).catch(async e=>{if(platz)await platz.weg((await platz.wartend()).map(x=>[x.id,null]));throw e;});', soll: ['falsches Passwort: nichts angerührt'] },
];
/* Bündel mit genau einer geänderten Datei; alles andere sind Verweise */
async function kopie(fall) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-still-gp-')), [ordner, name] = (fall.datei || '/').split('/');
  for (const e of await readdir(WWW)) if (e !== ordner) await symlink(join(WWW, e), join(ziel, e));
  if (!ordner) return ziel;
  await mkdir(join(ziel, ordner));
  for (const e of await readdir(join(WWW, ordner))) if (e !== name) await symlink(join(WWW, ordner, e), join(ziel, ordner, e));
  const s = await readFile(join(WWW, fall.datei), 'utf8'); if (s.split(fall.alt).length !== 2) throw new Error('toter Anker: ' + fall.name);
  let neu = s.replace(fall.alt, () => fall.neu); for (const [a, b] of fall.auch || []) { if (neu.split(a).length !== 2) throw new Error('toter Anker: ' + a); neu = neu.replace(a, () => b); }
  await writeFile(join(ziel, fall.datei), neu); return ziel;
}
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0, tot = 0;
for (const fall of FAELLE.filter(f => !nur || f.name.includes(nur))) {
  let ziel; try { ziel = await kopie(fall); } catch (e) { console.log('TOT  ', fall.name, '—', e.message); tot++; continue; }
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-tresor-schneller.mjs')], { env: { ...process.env, WWW: ziel, TEIL: fall.teil, FOTOS: '' }, encoding: 'utf8', timeout: 600000 });
  const aus = (r.stdout || '') + (r.stderr || ''), rot = r.status !== 0, fehlt = (fall.soll || []).filter(x => !aus.includes(x));
  const gruende = [...aus.matchAll(/error: [|'-]*\s*([^\n]*)/g)].map(x => x[1]).filter(x => !/subtests? failed/.test(x)).join(' · ').slice(0, 300);
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + gruende : ''); if (rot) durch++; }
  else if (rot && !fehlt.length) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', gruende); }
  else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— FALSCHER GRUND, erwartet: ' + fehlt.join(' · ') + ' — bekommen: ' + gruende : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
