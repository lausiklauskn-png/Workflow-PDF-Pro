// Gegenprobe zu test-suche-bedeutung.mjs: jede Sabotage muss die Probe ROT machen, das unveränderte Bündel bleibt grün. Je Fall eine Kopie des Bündels
// (Verweise auf www/, nur die geänderte Datei echt). NUR_FALL="…" fährt nur Fälle, deren Name das enthält. Drei Fälle laufen nebeneinander.
import { grundVon } from './gp-grund.mjs';
import { spawn } from 'node:child_process';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = join(root, 'www'), H = 'native/native-hintergrund.js', B = 'native/native-bibliothek.js', D = 'native/native-demo.js', S = 'native/native-stapel.mjs', P = 'native/native-sprache.mjs', K = 'native/native-karten.js', N = 'native/native-sinn.js', Z = 'native/pro-zeichen.js', BC = 'native/native-bibliothek.css';
const FAELLE = [
  { name: 'Kontrolle: unverändert grün', teil: '', gruen: true },
  { name: 'andere Hintergrundaufgaben halten nicht an', teil: 'A', datei: H, alt: "> eigene) return 'aufgabe';", neu: "> 99) return 'aufgabe';" },
  { name: 'Einordnen wartet auf seine eigene Aufgabe', teil: 'A', datei: H, alt: 'BED?.hg ? 1 : 0', neu: 'BED?.hg ? 0 : 0' },
  { name: 'Ablegen hält nicht an', teil: 'A', datei: S, alt: 'legtAb: () => _legt > 0', neu: 'legtAb: () => false' },
  { name: 'nach dem Ablegen für immer angehalten', teil: 'A', datei: S, alt: 'finally { _legt--; }', neu: 'finally { }' },
  { name: 'Texterkennung hält nicht an', teil: 'A', datei: H, alt: "if (zeile && !zeile.hidden) return 'texterkennung';", neu: '' },
  { name: 'Tippen hält nicht an', teil: 'A', datei: H, alt: "'keydown', 'input', ", neu: '' },
  { name: 'jede Mausbewegung hält an', teil: 'A', datei: H, alt: "&& (art !== 'pointermove' || e.buttons)", neu: '' },
  { name: 'Ring auch beim stillen Einordnen', teil: 'B', datei: N, alt: "B.zustand === 'ordnet' && B.still ? 'bereit' : B.zustand,", neu: 'B.zustand,' },
  { name: 'stilles Einordnen sperrt die Demo', teil: 'B', datei: D, alt: ' && !b.still', neu: '' },
  { name: 'Zählerpunkt für still Einzuordnendes', teil: 'B', datei: B, alt: ' && w.EINST.bedAngehalten', neu: '' },
  { name: 'Tipp lädt ohne Frage', teil: 'C', datei: Z, alt: 'if (await o.liegtDa()) { an(false); return; }', neu: '{ an(true); return; }' },
  { name: 'Zeile des Kerns steht wieder da', teil: 'C', datei: BC, alt: 'html.wpp-neu :is(#bedeutungLeiste, [data-bed-angebot]) { display: none !important; }', neu: '' },
  { name: 'Frage ohne Größe', teil: 'C', datei: Z, alt: 'Dafür lädt die App einmal {m} MB von', neu: 'Dafür lädt die App ein Modell von' },
  { name: 'freier Platz wird nicht geprüft', teil: 'C', datei: Z, alt: 'frei !== null && frei < brauchtMb * 1e6', neu: 'false' },
  { name: 'ohne Netz wird trotzdem Laden angeboten', teil: 'C', datei: Z, alt: "navigator.onLine === false ? t('keinNetz') : ''", neu: "''" },
  { name: 'Arbeitsspeicher wird nicht geprüft', teil: 'C', datei: Z, alt: 'navigator.deviceMemory && navigator.deviceMemory < 2', neu: 'false' },
  { name: 'Zeichen liegt auf dem Mikrofon', teil: 'C', datei: BC, alt: 'position: absolute; right: 88px;', neu: 'position: absolute; right: 60px;' },
  { name: 'Tipp beim Laden schaltet aus', teil: 'M', datei: Z, alt: "if (s.art === 'laedt') {", neu: 'if (false) {' },
  { name: 'Ring steht still', teil: 'M', datei: Z, alt: "Math.max(0, Math.min(100, Math.floor(s.prozent || 0)))", neu: '0' },
  { name: 'Anhalten tut nichts', teil: 'M', datei: N, alt: 'anhalten: () => W().bedeutung.einordnenStopp(),', neu: 'anhalten: () => {},' },
  { name: '„Erneut versuchen“ tut nichts', teil: 'M', datei: N, alt: "querySelector('[data-bed-nochmal]')?.click(),", neu: "querySelector('[data-bed-nie]')?.click()," },
  { name: 'Tipp schaltet nicht aus', teil: 'M', datei: Z, alt: "if (s.art === 'bereit') { await aus(); return; }", neu: "if (s.art === 'bereit') return;" },
  { name: 'Modell in der Ablage gilt ungeprüft als da (Karte abgezogen)', teil: 'F', datei: P, alt: "if (!i || !i.da || Number(i.groesse) !== n) return await ablageErreichbar() ? 'nein' : 'zu';", neu: '' },
  { name: 'Ablage abgezogen gilt als „fehlt“', teil: 'H', datei: P, alt: "if ((await nativ.info(o))?.da) return true; return false;", neu: 'return true; return false;' },
  { name: 'abgezogen löscht das Gemerkte', teil: 'H', datei: P, alt: "else if (wo === 'nein' || wo === 'falsch') e.bedeutungAblage = false;", neu: 'else e.bedeutungAblage = false;' },
  { name: 'Modell einer anderen App wird nicht erkannt', teil: 'H', datei: P, alt: "  if (!nativ) return '';\n  const p = paket('bedeutung');", neu: "  if (!nativ || !E().bedeutungAblage) return '';\n  const p = paket('bedeutung');" },
  { name: 'Karte wieder da, aber nichts startet', teil: 'H', datei: P, alt: "if (document.visibilityState === 'visible' && ab.bedeutung === 'zu')", neu: 'if (false)' },
  { name: 'Freigabe weg gilt als keine Ablage', teil: 'H', datei: P, alt: "else if (nativ && E().bedeutungAblage) wo = 'zu';", neu: '' },
  { name: 'Hülle sagt nicht, dass der Tresor zu ist', teil: 'J', datei: 'native/native-vault.js', alt: 'WFP.speicherGesperrt=()=>gate.blocked||gate.fault||gate.pausing;', neu: 'WFP.speicherGesperrt=()=>false;' },
  { name: 'offener Tresor gilt als gesperrt', teil: 'J', datei: 'native/native-vault.js', alt: 'WFP.speicherGesperrt=()=>gate.blocked||', neu: 'WFP.speicherGesperrt=()=>true||' },
  { name: 'halbe Kopie gilt als da', teil: 'K', datei: 'assets/app.js', alt: 'const ganz = basis => MODELL_DATEIEN.every(f => da.has(basis + f));', neu: 'const ganz = () => true;' },
  { name: 'Ablage wird nicht nachgesehen', teil: 'K', datei: 'assets/app.js', alt: 'if (u && u.origin === location.origin && !BED.ohneOrdner)', neu: 'if (false)' },
  { name: 'leere Prüfsumme löscht das gute Modell', teil: 'H', datei: P, alt: "if (!h) throw new Error('Ablage nicht erreichbar');", neu: '' },
  { name: 'Frage, obwohl das Modell da ist', teil: 'L', datei: Z, alt: 'if (await o.liegtDa()) { an(false); return; }', neu: '' },
  { name: 'Modell da, aber es geht nicht von selbst an', teil: 'L', datei: N, alt: 'void z.einschaltenVonSelbst();', neu: ';' },
  { name: 'halbes Modell gilt als geladen', teil: 'L', datei: N, alt: "['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'].every(", neu: "['config.json'].every(" },
  { name: 'selbst Ausgeschaltetes geht wieder an', teil: 'L', datei: N, alt: 'W().EINST.bedeutung !== false && feld.value.trim()', neu: 'feld.value.trim()' },
  { name: 'Zeichen bietet Laden an, statt nachzusehen', teil: 'H', datei: N, alt: "() => window.WPPSprache?.bedeutungWo?.() === 'zu'", neu: '() => false' },
  { name: 'gelöschtes Modell bleibt für immer „nicht erreichbar“', teil: 'H', datei: P, alt: "erreichbar = wo === 'ja' || await ablageErreichbar();", neu: "erreichbar = wo === 'ja';" },
  { name: 'neue Fassung räumt das Modell weg', teil: 'I', datei: 'sw.js', alt: 'n.startsWith(EIGENE_SCHALE) && n !== CACHE_VERSION && !BLEIBT.includes(n)', neu: 'n !== CACHE_VERSION' },
  { name: 'Hülle rechnet je nachgelegtem Stück alles neu', teil: 'E', datei: K, alt: 'still: m => nachgelegt(m) || wartet(m),', neu: 'still: () => false,' },
  { name: 'Karten werden nicht fertiggemacht', teil: 'E', datei: K, alt: 'if (d && FERTIG.get(k) !== merkmal(d, lage))', neu: 'if (!d)' },
  { name: '„⋯“ liegt auf dem Fundtext', teil: 'D', datei: 'native/native-karten.css', alt: '.dok-fund { margin-bottom: 1.375rem; }', neu: '.dok-fund { margin-bottom: 0; }' },
  { name: '„AU“ am Auto gilt als Krankschreibung', teil: 'G', datei: 'assets/alltagswoerter.js', alt: 'f.ohneAu && AM_AUTO.test(text) ? f.ohneAu : f', neu: 'f' },
  { name: 'Rechensatz unter den Treffern', teil: 'D', datei: 'native/native-karten.css', alt: '[data-bed-grenze] { display: none; }', neu: '[data-bed-grenze] { display: block; }' },
  { name: '„älteste zuerst“ kommt beim Kern nicht an', teil: 'E', datei: B, alt: 'window.WFPListeUmgedreht = sortAb;', neu: '' }
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-such-gp-'));
  const echt = new Set(['native', ...(f.datei?.includes('/') ? [f.datei.split('/')[0]] : [])]);   // diese Ordner als echte Ordner, sonst schriebe die Sabotage durch den Verweis ins Bündel
  for (const e of await readdir(WWW)) { if (e === f.datei) continue; if (!echt.has(e)) { await symlink(join(WWW, e), join(ziel, e)); continue; }
    await mkdir(join(ziel, e)); for (const x of await readdir(join(WWW, e))) if (e + '/' + x !== f.datei) await symlink(join(WWW, e, x), join(ziel, e, x)); }
  if (f.datei) { const s = await readFile(join(WWW, f.datei), 'utf8'); if (s.split(f.alt).length !== 2) throw new Error('Anker ' + (s.split(f.alt).length - 1) + '-mal'); await mkdir(dirname(join(ziel, f.datei)), { recursive: true }); await writeFile(join(ziel, f.datei), s.replace(f.alt, () => f.neu)); }
  return ziel;
}
const fahren = (ziel, teil) => new Promise(r => { let stdout = ''; const p = spawn(process.execPath, ['--test', '--test-reporter=tap', join(root, 'tools/native/test-suche-bedeutung.mjs')], { env: { ...process.env, WWW: ziel, FOTOS: '', TEIL: teil }, timeout: 300000 }); p.stdout.on('data', d => stdout += d); p.stderr.on('data', d => stdout += d); p.on('close', status => r({ status, stdout, stderr: '' })); });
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
