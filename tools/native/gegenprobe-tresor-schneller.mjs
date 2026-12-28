// Gegenprobe zu tools/native/test-tresor-schneller.mjs: mit je einer Sabotage muss die Probe ROT werden, aus dem genannten Grund (soll).
// Kontrolle: das unveränderte Bündel ist grün. NUR_FALL="…" fährt nur Fälle, deren Name das enthält.
import { grundVon } from './gp-grund.mjs';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const WWW = join(root, 'www'), NV = 'native/native-vault.js', Z = 'native/vault-zwischen.js', DB = 'native/vault-db.js', D = 'native/native-dokument.js', G = 'native/vault-gate.js';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ2345679', gruen: true },
  { name: 'Alter Stand: jede Datei gleich in den Tresor', teil: 'A', datei: NV, alt: "const platzFuer=state=>typeof api.zwischenSchluessel==='function'", neu: "const platzFuer=state=>false&&typeof api.zwischenSchluessel==='function'", soll: ['kein einziger Ruf an die Ablage'] },
  { name: 'Vorab-Lesen der ganzen Datei', teil: 'A', datei: G, alt: "then(stand => { if (stand) MARKEN.set(bytes, stand); });", neu: "then(() => {});", soll: ['kein einziger Ruf an die Ablage'] },
  { name: 'Zwischenplatz unverschlüsselt', teil: 'A', datei: Z, alt: "daten: await g.crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, await zumSchreiben(), klar) };", neu: "daten: (await zumSchreiben(), klar) };", soll: ['nicht lesbar'] },
  { name: 'Keine Höchstzeit bei Dauerbetrieb', teil: 'B', datei: DB, alt: 'Math.min(sammeln.ruheMs || 10000, seit + (sammeln.hoechstensMs || 60000) - jetzt)', neu: '(sammeln.ruheMs || 10000)', soll: ['Höchstzeit'] },
  { name: 'Nach einem Absturz nicht eingespielt', teil: 'C', datei: NV, alt: '{if(platz)await zwischenEinspielen();await notstand', neu: '{await notstand', soll: ['beide Striche wieder da'] },
  { name: 'Neuerer Stand im Tresor wird überschrieben', teil: 'C', datei: NV, alt: 'if(basis.includes(ref)){await gebunden.dateiMitText', neu: 'if(true){await gebunden.dateiMitText', soll: ['nicht gesicherter Stand'] },
  { name: 'Eigener Stand ohne Kopie verworfen', teil: 'C', datei: NV, alt: "if(doc&&!await original.get('docs',id)){\n        for", neu: "if(false){\n        for", soll: ['nicht gesicherter Stand'] },
  { name: 'Zwischenplatz gelöscht, bevor es bestätigt ist', teil: 'D', datei: DB, alt: '      const r = journal.mutate(async () => [', neu: '      if (dateien.length) await0(platz.weg(dateien.map(x => [x.id, x.stempel])));\n      function await0(p) { void p; }\n      const r = journal.mutate(async () => [', soll: ['bleibt der Zwischenplatz gültig'] },
  { name: 'Hintergrund: „versucht“ gilt als geschrieben', teil: 'E', datei: DB, alt: '      const r = journal.mutate(async () => [', neu: '      if (dateien.length) await0(platz.weg(dateien.map(x => [x.id, x.stempel])));\n      function await0(p) { void p; }\n      const r = journal.mutate(async () => [', soll: ['zählt nicht'] },
  { name: 'Schlüssel bleibt nach dem Leeren liegen', teil: 'E', datei: NV, alt: 'if(await gebunden.aufraeumen(stricheOffen)&&n===geholt)return;', neu: '', soll: ['Schlüssel weggeworfen'] },
  { name: 'Sperren: Schlüssel bleibt', teil: 'F', datei: NV, alt: 'await gebunden?.aufraeumen(stricheOffen).catch(()=>{});await api.lock();', neu: 'await api.lock();', soll: ['true !== false'] },
  { name: 'Sperren: nicht gesagt, was wartet', teil: 'F', datei: NV, alt: "text.after(p);}).catch(()=>{});", neu: "}).catch(()=>{});", soll: ['nativeWartetNoch'] },
  { name: 'Ablagewechsel trotz ungespeicherter Änderung', teil: 'G', datei: NV, alt: "if(gate.fault)throw Error('VAULT_WRITE_UNCONFIRMED');}catch{throw Error('VAULT_WECHSEL_ERST');}}", neu: "}catch{/* egal */}}", soll: ['Erst muss alles gespeichert sein'] },
  { name: 'Alte Ablage behält ihren Schlüssel', teil: 'G', datei: NV, alt: '        await alt?.aufraeumen(stricheOffen).catch(()=>{});', neu: '', soll: ['true !== false'] },
  { name: 'Zwischenplatz voll: gilt trotzdem als gesichert', teil: 'H', datei: DB, alt: '        if (!await gemerkt) await schreibeJetzt();', neu: '        await gemerkt;', soll: ['aufgelöst erst, wenn es im Tresor steht'] },
  { name: 'Wenig Speicher: trotzdem gesammelt', teil: 'H', datei: DB, alt: ' || sammeln.knapp()) {', neu: ') {', soll: ['unter 2 GB frei'] },
  { name: 'Umzug lässt den Schlüssel der alten Ablage liegen', teil: 'G', datei: NV, alt: 'await alt?.aufraeumen(stricheOffen).catch(()=>{});', neu: '', soll: ['true !== false'] },
  { name: 'Schlüssel verloren: still gelöscht', teil: 'I', datei: NV, alt: "verloren.push({id:x.id,stempel:x.stempel,name:doc?.name||x.id,zeit:x.zeit});continue;", neu: "weg.push([x.id,x.stempel]);continue;", soll: ['noch nichts gelöscht'] },
  { name: 'Schlüssel verloren: ungefragt durch neuen ersetzt', teil: 'I', datei: Z, alt: "if (!unlesbar(error) || (await wartend()).length) throw error;", neu: "if (!unlesbar(error)) throw error;", soll: ['ungefragt ersetzt'] },
  { name: 'App liest den alten Stand', teil: 'J', datei: DB, alt: '        if (platz && dSicht[store] && dNahe(id)) return dSicht[store](dNahe(id));\n', neu: '', auch: [['!fremd && platz && dSicht[store] && dNahe(id) ?', 'false ?']], soll: ['eins'] },
  { name: 'Veraltete Vektoren gelten weiter', teil: 'J', datei: DB, alt: "          if (store === 'vektoren') return list.filter(r => !dNahe(vektorVon(r.id)));\n", neu: '', soll: ['vek'] },
  { name: 'Löschen lässt den Zwischenstand liegen', teil: 'J', datei: DB, alt: "void derReihe(() => platz.weg([[id, null]])).catch(() => {}); } if (store === 'docs')", neu: "} if (store === 'docs')", soll: ['Zwischenplatz wird nicht leer'] },
  { name: 'Mehrere Stände je Dokument (gelöschte Seiten bleiben)', teil: 'K', datei: Z, alt: 'const satz = { key: key(id), vaultId,', neu: "const satz = { key: key(id) + '|' + stempel, vaultId,", soll: ['Zwischenplatz wird nicht leer'] },
  { name: 'Striche im Klartext', teil: 'L', datei: D, alt: "var g = siegel(); if (g && g.zu) return Promise.reject(new Error('VAULT_LOCKED')); return g ? g.merken(", neu: 'var g = null; return g ? g.merken(', soll: ['versiegelt'] },
  { name: 'Geänderte PDF lesbar auf der Platte', teil: 'M', datei: Z, alt: 'sitzung: SITZUNG, ...x };', neu: 'sitzung: SITZUNG, ...x, klar: inhalt.bytes };', soll: ['nirgends lesbar'] },
  { name: 'Nicht lesbare Datei hält die Ablage zu', teil: 'N', datei: NV, alt: '}catch{/* nicht zu lesen: Seitenliste', neu: '}catch(e){throw e;/* nicht zu lesen: Seitenliste', soll: ['Timeout'] },
  { name: 'Strich wartet auf den Tresor', teil: 'O', datei: DB, alt: 'standVon: id => !fremd && dNahe(id) ?', neu: 'standVon: id => false ?', soll: ['obwohl der Tresor noch am ersten schreibt'] },
  { name: 'Lesen überholt ein anderes Schreiben', teil: 'O', datei: DB, alt: 'fremd++; const r = journal.mutate(build), da = () => { fremd--; };', neu: 'const r = journal.mutate(build), da = () => {};', soll: ['gilt dessen Stand'] },
  { name: 'Schlüssel weg: Strich still gelöscht', teil: 'P', datei: D, alt: 'concat(stricheNotstand && stricheNotstand.unlesbar || [])', neu: 'concat([])', soll: ['wppGeblieben'] },
  { name: 'Versiegelte Striche überleben ihr Dokument', teil: 'P', datei: D, alt: 'if (c.value.k === k) c.delete();', neu: '', soll: ['mit dem Dokument weg'] },
  { name: 'Falsches Passwort: Wartendes gelöscht', teil: 'F', datei: NV, alt: 'const answer=await api.unlock({location:wanted.location,language:language()});', neu: 'const answer=await api.unlock({location:wanted.location,language:language()}).catch(async e=>{if(platz)await platz.weg((await platz.wartend()).map(x=>[x.id,null]));throw e;});', soll: ['falsches Passwort: nichts angerührt'] },
  { name: 'Verlorenes löschen nimmt auch den neueren Stand mit', teil: 'Q', datei: NV, alt: 'await p.verwerfen(verloren.map(x=>[x.id,x.stempel]));', neu: 'await p.verwerfen(verloren.map(x=>[x.id,null]));', soll: ['der neuere Stand bleibt'] },
  { name: 'Verlorenes löschen ersetzt einen guten Schlüssel', teil: 'Q', datei: Z, alt: 'await this.weg(paare); await loslassen(); }', neu: 'await this.weg(paare); schluessel = einlesen(true); await schluessel; }', soll: ['der Schlüssel ist gut und bleibt'] },
  { name: 'Tresor zu gilt als „kein Tresor“: Strich im Klartext', teil: 'R', datei: NV, alt: 'siegel:()=>!active?gate.blocked||gate.fault?{zu:true}:null:', neu: 'siegel:()=>!active?null:', soll: ['nativeNurImSpeicher'] },
  { name: 'Tresor zu: Strich bleibt danach nur im Speicher', teil: 'R', datei: D, alt: 'sagen(); void nachlegen(this);', neu: 'sagen();', soll: ['nachversiegelt'] },
  { name: 'Tresor zu: der Person nicht gesagt', teil: 'R', datei: D, alt: 'v.nurImSpeicher(speicher.size + wartet.size)', neu: 'void 0', soll: ['nativeNurImSpeicher'] },
  { name: 'Eingespielt bei wenig Speicher: Eintrag bleibt', teil: 'S', datei: NV, alt: 'await gebunden.dateiMitText(x.id,x.inhalt.bytes,x.inhalt.texte,true);weg.push([x.id,x.stempel]);n++;', neu: 'await gebunden.dateiMitText(x.id,x.inhalt.bytes,x.inhalt.texte,true);n++;', soll: ['Zwischenplatz wird nicht leer'] },
  { name: 'Reihenfolge hängt am Prüfwert', teil: 'T', datei: DB, alt: "x.hashP.catch(() => {});\n", neu: "x.hashP.catch(() => {}); await x.hashP;\n", soll: ['der spätere Aufruf gilt'] },
  { name: 'Löschen räumt nach laufendem Schreiben nicht nach', teil: 'T', datei: 'native/native-ocr.js', alt: "String(id).indexOf('~') < 0 && folgen.has(id))", neu: "false)", soll: ['keine verwaiste Datei'] },
  { name: 'Löschhülle erst mit der ersten Textschicht', teil: 'T', datei: D, alt: 'window.WPPOcr.loeschenMit(DB); if (!DB', neu: 'void 0; if (!DB', soll: ['nichts bleibt'] },
  { name: 'Neuerer Seitentext gilt als schon geschrieben', teil: 'U', datei: NV, alt: 'gleicheDatei&&(!basis.includes(ref)||await textGleich(x))', neu: 'gleicheDatei', soll: ['Neuer erfundener Text'] },
  { name: 'Zweites Fenster wirft den Schlüssel weg', teil: 'V', datei: Z, alt: 'return L ? L.request(', neu: 'return false ? L.request(', soll: ['Fenster 1 benutzt ihn noch'] },
  { name: 'Striche-Datenbank mit festem Namen', teil: 'W', datei: D, alt: "(window.WPPSpeicherNamen || {}).striche || 'WPPStricheNotstand1'", neu: "'WPPStricheNotstand1'", soll: ['Vorgabe-Name nicht benutzt'] },
  { name: 'Zwischenplatz mit festem Namen', teil: 'W', datei: Z, alt: "(g.WPPSpeicherNamen || {}).zwischen || 'WPPTresorZwischen1'", neu: "'WPPTresorZwischen1'", soll: ['0 !== 1'] },
  { name: 'Notiz-Entwurf: der erste gilt', teil: 'Z', datei: D, alt: "if (inhalt.get(nr) !== e) return; if (istZu()) return warten(api, nr, { op: e.op }); return sicher(e,", neu: "return; return sicher(e,", soll: ['der letzte Entwurf gilt'] },
  { name: 'Notiz-Entwurf legt Gelöschtes wieder an', teil: 'Z', datei: D, alt: "r.onsuccess = function () { if (r.result) s.put(versiegelt(r.result, x, e)); }; }); }); });\n        reihe", neu: "r.onsuccess = function () { s.put(versiegelt(r.result || { nr: nr }, x, e)); }; }); }); });\n        reihe", auch: [['if (inhalt.get(nr) !== e) return; if (istZu())', 'if (istZu())']], soll: ['kein Wiederanlegen'] },
  { name: 'Offenes aus 1.0.32 bleibt lesbar', teil: 'Z', datei: D, alt: 'if (g) await offenVersiegeln(e);', neu: '', soll: ['auch Offenes aus 1.0.32 ist versiegelt'] },
  { name: 'Abdruck erst im zweiten Schreibvorgang', teil: '2', datei: D, alt: 'await sicher(e.druck ? { k: e.k, op: e.op, wo: e.wo, seiten: e.seiten, druck: e.druck } : ', neu: 'await sicher(', soll: ['der Abdruck ist noch da'] },
  { name: 'Entwurf bei geschlossener Ablage: verschwindet still', teil: 'Z', datei: D, alt: 'var api = this; if (istZu()) return warten(api, nr, { op: e.op });', neu: 'var api = this; if (istZu()) return Promise.resolve();', soll: ['Hinweis zählt den wartenden Entwurf nicht mit'] },
  { name: 'Entwurf bei geschlossener Ablage: nach dem Öffnen nicht nachgelegt', teil: 'Z', datei: D, alt: 'if (w.op) await api.ersetzen(p2[0], { op: w.op });', neu: '', soll: ['auch der bei geschlossener Ablage'] },
  { name: 'Zweites Fenster überspringt das Wartende', teil: '3', datei: Z, alt: "einspielen: tun => (L ? L.request(SPERRE + '|einspielen', { mode: 'exclusive' }, tun) : tun()),", neu: "einspielen: async tun => { if ((await L.query()).held.some(x => x.name === SPERRE)) return; return tun(); },", soll: ['Fenster 2 zeigt den wartenden Strich'] },
  { name: 'Eintrag eines anderen Fensters wird ersetzt', teil: '3', datei: Z, alt: 'if (r.result && r.result.sitzung !== SITZUNG) satz.key = daneben; else s.delete(daneben);', neu: '', soll: ['nichts still verloren'] },
  { name: 'Zwei Einträge: der spätere überschreibt den früheren', teil: '3', datei: NV, alt: 'if(gesehen.has(x.id))await gebunden.schreibeJetzt();', neu: '', soll: ['nichts still verloren'] },
  { name: 'Zwei Fenster spielen zugleich ein', teil: '4', datei: NV, alt: 'if(platz)await platz.einspielen(alles);else await alles();', neu: 'await alles();', soll: ['keine Kopie'] },
  { name: 'Zwischenplatz wirft gleich: unbehandelter Seitenfehler', teil: 'H', datei: Z, alt: 'catch (error) { ab(error); }', neu: 'finally { /* nicht gefangen */ }', soll: ['kein unbehandelter Seitenfehler'] },
  /* Nur ein Fenster je Ablage, Einspielen (1.0.34) */
  { name: 'Zweites Fenster öffnet dieselbe Ablage', teil: '5', datei: NV, alt: 'if(!state.configured||!navigator.locks)return Promise.resolve();', neu: 'return Promise.resolve();', soll: ['nativeWarten'] },
  { name: 'Sperre des Fensters nur geteilt', teil: '5', datei: NV, alt: "{mode:'exclusive'},()=>{ja();return bis;}", neu: "{mode:'shared'},()=>{ja();return bis;}", soll: ['nativeWarten'] },
  { name: 'Gesperrte Ablage bleibt vergeben', teil: '5', datei: NV, alt: 'platz?.vergessen();loslassen();await boot();', neu: 'platz?.vergessen();await boot();', soll: ['gesperrt: freigegeben'] },
  { name: 'Hinweis mit Knöpfen, die nichts tun', teil: '5', datei: NV, alt: "panel.dataset.wppUb='ohne';", neu: '', soll: ['trotzdem öffnen'] },
  { name: 'Einspielen legt die Datei noch einmal ab', teil: '6', datei: NV, alt: 'x.inhalt.texte,true);weg.push', neu: 'x.inhalt.texte);weg.push', soll: ['1. Abbruch: ein Eintrag, nicht mehr'] },
  { name: 'Kopie wird beim Einspielen noch einmal abgelegt', teil: '6', datei: NV, alt: 'await gebunden.dateiMitText(d.id,bytes,texte,true);', neu: 'await gebunden.dateiMitText(d.id,bytes,texte);', soll: ['Abbruch: ein Eintrag'] },
  { name: 'Einspielen hängt ohne Hinweis', teil: '7', datei: NV, alt: "setTimeout(()=>wartenZeigen('oeffnenLange'),15000)", neu: '0', soll: ['nativeWarten'] },
  { name: 'Wartende Fassung derselben Sitzung wird ersetzt', teil: '8', datei: Z, alt: "const SITZUNG = LAUF + '.' + (++oeffnung);", neu: 'const SITZUNG = LAUF;', soll: ['die wartende Fassung ist unberührt'] },
  /* Aufräumen im Hintergrund auf einem langsamen Gerät (1.0.38) */
  { name: 'Hintergrund: nach fester Zahl aufgegeben', teil: '9', datei: NV, alt: "&&Date.now()<ende;ms=Math.min(10000,ms*1.5))", neu: "&&ende-Date.now()>297600;ms=400)", soll: ['nach dem Ende des Wartenden: Schlüssel weggeworfen'] },
  { name: 'Hintergrund: Schlüssel weg, während ein Strich noch rechnet', teil: '9', datei: NV, alt: 'if(await gebunden.aufraeumen(stricheOffen)&&n===geholt)return;', neu: 'if(await gebunden.aufraeumen(async()=>0))return;', soll: ['solange der Strich wartet, bleibt der Schlüssel'] },
  { name: 'Hintergrund: späte Änderung lässt einen neuen Schlüssel liegen', teil: '9', datei: NV, alt: 'if(hinten())setTimeout(()=>{if(hinten()&&!hintenLaeuft)void hintenAufraeumen().catch(()=>{});},400);', neu: '', soll: ['späte Änderung im Hintergrund: auch der neue Schlüssel geht'] },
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
  const zeit = rot && /^ZEIT/.test(grundVon(r)) ? 'ZEIT ' : '', gruende = zeit + [...aus.matchAll(/error: [|'-]*\s*([^\n]*)/g)].map(x => x[1]).filter(x => !/subtests? failed/.test(x)).join(' · ').slice(0, 300);
  if (fall.gruen) { console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— ' + gruende : ''); if (rot) durch++; }
  else if (rot && !fehlt.length) { gefangen++; console.log('ROT  ', fall.name, '— gefangen:', gruende); }
  else { durch++; console.log(rot ? 'ROT  ' : 'GRÜN ', fall.name, rot ? '— FALSCHER GRUND, erwartet: ' + fehlt.join(' · ') + ' — bekommen: ' + gruende : '— DURCHGERUTSCHT'); }
  await rm(ziel, { recursive: true, force: true });
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht · ${tot} tote Anker`);
process.exit(durch || tot ? 1 : 0);
