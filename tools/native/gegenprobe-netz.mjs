#!/usr/bin/env node
// Gegenprobe „Im Netz antworten“ (gesperrte Ablage 23.12.2026, nur im eigenen Netz 28.12.2026): je Fall wird die Korrektur in einer Wegwerf-Kopie zurückgenommen,
// tools/native/test-netz.mjs muss dann mit genau der genannten Zeile rot werden. Braucht WFP_CHROMIUM wie die Probe. NUR_FALL=<Teil des Namens>.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), N = 'native/native-netz.js';
const FAELLE = [
  { name: 'Kontrolle', gruen: true },
  { name: 'Ohne Wächter', datei: N, alt: 'match: waechter(dieser.mitAusschnitt ? antwortFilter(suche, { istEigen: eigen, texte: () => texteLive }) : suche, darf) });', neu: 'match: dieser.mitAusschnitt ? antwortFilter(suche, { istEigen: eigen, texte: () => texteLive }) : suche });', soll: 'während der Antwort gesperrt' },
  { name: 'Nach der Suche nicht mehr geprüft', datei: N, alt: 'return darfJetzt() ? h : nie(); };', neu: 'return h; };', soll: 'mitten in der Antwort: keine Antwort' },
  { name: 'Vor der Suche nicht geprüft und danach leer', datei: N, alt: 'if (!darfJetzt()) return nie(); const h = await echt.queryLocal(frage, k, opts); return darfJetzt() ? h : nie(); };', neu: 'const h = await echt.queryLocal(frage, k, opts); return darfJetzt() ? h : []; };', soll: 'Leitung (nur die Hülle), gesperrt: NICHTS geht hinaus' },
  { name: 'Leere Antwort statt keiner', datei: N, alt: 'nie = () => new Promise(() => {});', neu: 'nie = () => [];', soll: 'Leitung (nur die Hülle), gesperrt: NICHTS geht hinaus' },
  { name: 'Netz bei der Frage nicht geprüft', datei: N, alt: '(lauf.an || lauf.beginnt) && eigen() && !zu();', neu: '(lauf.an || lauf.beginnt) && !zu();', soll: 'keine Antwort, der Riegel sagt nein' },
  { name: 'Netz gilt schon vor dem Ableiten als eigenes', datei: N, alt: "const eigen = () => lage() === 'eigen';", neu: "const eigen = () => ['eigen', 'wird-abgeleitet'].includes(lage());", soll: 'Netz jetzt „wird-abgeleitet“: keine Antwort' },
  { name: 'Ein Raum gilt als eigenes Netz', datei: N, alt: "const eigen = () => lage() === 'eigen';", neu: "const eigen = () => ['eigen', 'raum'].includes(lage());", soll: 'Netz „raum“: Antworten lässt sich nicht einschalten' },
  { name: 'Einschalten wartet nicht auf das Ableiten', datei: N, alt: "for (let i = 0; i < 50 && lage() === 'wird-abgeleitet'; i++) await new Promise(g => setTimeout(g, 100)); ", neu: '', soll: 'Einschalten wartet darauf' },
  { name: 'Riegel erst mit dem Schalter', datei: N, alt: '  wachen();\n', neu: '', soll: 'Der Riegel von Modul 23 steht ab dem Laden' },
  { name: 'Riegel geht mit dem Ausschalten', datei: N, alt: "    riegeln();\n    return { ok: true };", neu: "    try { r.configure({ canAnswer: null }); } catch {}\n    return { ok: true };", soll: 'aus: der Riegel bleibt und sagt nein' },
  { name: 'Ohne Riegel lässt es sich nicht einschalten', datei: N, alt: 'try { r.configure({ canAnswer: darf }); } catch { /* kennt ihn nicht */ }', neu: 'r.configure({ canAnswer: darf });', soll: 'Modul 23 ohne Riegel' },
  { name: 'Aus ohne Wächter', datei: N, alt: "match: m && typeof m.queryLocal === 'function' ? waechter(m, darf) : null });", neu: 'match: null });', soll: 'Leitung (nur die Hülle), öffentlich gefragt' },
  { name: 'Bestand allgemein angemeldet', datei: N, alt: '      dieser.an = true; dieser.beginnt = false;', neu: '      m.setLocalCorpus(korpus); dieser.an = true; dieser.beginnt = false;', soll: 'der Bestand ist nicht allgemein angemeldet' },
  { name: 'Bestand über prepareCorpus angemeldet', datei: N, alt: 'r.configure({ prepareCorpus: null, match: waechter(dieser', neu: 'r.configure({ prepareCorpus: korpus, match: waechter(dieser', soll: 'der Bestand ist nicht allgemein angemeldet' },
  { name: 'Bestand nur einmal gelesen', datei: N, alt: 'const suche = mitBestand(m, korpus);', neu: 'const fest = await korpus(), suche = mitBestand(m, () => fest);', soll: 'ohne Aus/An gefunden' },
  { name: 'Sprachmodell selbst geladen', datei: N, alt: "typeof W.WFP.modellBereit === 'function'", neu: 'false', soll: 'nur über den Kern bereitgemacht' },
  { name: 'Ohne Kennung nur die technische Meldung', datei: N, alt: 'if (!s || !s.id) {', neu: 'if (false) {', soll: 'Ohne Kennung im Netz' },
  { name: 'Modellkennung nicht geprüft', datei: N, alt: ' || !selbesModell(k.sig)', neu: '', soll: 'nur was damit eingeordnet ist, wird verglichen' },
  { name: 'Kennung nicht zu ermitteln gilt als gleich', datei: N, alt: 'catch { return false; }\n  }\n  /** Gesperrt', neu: 'catch { return true; }\n  }\n  /** Gesperrt', soll: 'Kennung nicht zu ermitteln' },
  { name: 'Bestand wird auch gesperrt gelesen', datei: N, alt: 'if (!W.indexedDB || zu()) return', neu: 'if (!W.indexedDB) return', soll: 'auch wer den Bestand direkt liest' },
  { name: 'Gestörte Ablage gilt als offen', datei: N, alt: '(g.blocked || g.fault || g.pausing)', neu: '(g.blocked || g.pausing)', soll: 'Ablage gestört' },
  { name: 'Sperren im Gang gilt als offen', datei: N, alt: '(g.blocked || g.fault || g.pausing)', neu: '(g.blocked || g.fault)', soll: 'Ablage wird gerade gesperrt' },
  { name: 'Altes „an“ bleibt gemerkt', datei: N, alt: "&& !netzGespeichert()) { merken({ an: false }); return; }", neu: '&& !netzGespeichert()) return;', soll: 'das alte „an“ ist vergessen' },
  { name: 'Start vergisst, obwohl ein Chefcode gespeichert ist', datei: N, alt: ' && !netzGespeichert())', neu: ')', soll: 'Netz oeffentlich, Chefcode gespeichert' },
  { name: 'Entfernter Chefcode lässt „an“ stehen', datei: N, alt: '    aus(); merken({ an: false });\n', neu: '', soll: 'nach neuem Code bleibt das Antworten aus' },
  { name: 'Kasten folgt dem Chefcode nicht', datei: N, alt: 'zuletzt = zeichnen(); setTimeout(folgen, 700);\n    return el;', neu: 'zuletzt = zeichnen();\n    return el;', soll: 'folgt dem Chefcode bei offenen Einstellungen' },
  { name: 'Schalter öffentlich nicht grau', datei: N, alt: 's1.c.disabled = s2.c.disabled = !s.eigen;', neu: 's2.c.disabled = !s.eigen;', soll: 'beide Schalter grau' },
  { name: 'Ohne Modell auf dem Gerät trotzdem an', datei: N, alt: "if (!await e.ladeVomGeraet()) return nein(t('keinModell'));", neu: 'await e.ladeVomGeraet();', soll: 'still nachgesehen' },
  { name: 'Kasten verschweigt das fehlende Sprachmodell', datei: N, alt: "(s.ohneModell ? t('ohneModell') : '')", neu: "''", soll: 'ohne Sprachmodell steht da' },
  { name: 'Schalter ohne „(Test)“', datei: N, alt: "'Отвечать другим (тест)'", neu: "'Отвечать другим'", soll: 'Kasten ru: Schalter heißt' },
];
const nur = process.env.NUR_FALL || ''; let gefangen = 0, durch = 0;
const laufen = (args, env) => new Promise(ja => { const k = spawn(process.execPath, args, { env, timeout: 240000 }); let stdout = '', stderr = ''; k.stdout.on('data', d => { stdout += d; }); k.stderr.on('data', d => { stderr += d; }); k.on('close', status => ja({ status, stdout, stderr })); });
async function einer(f) {
  const tmp = mkdtempSync(join(tmpdir(), 'wpp-netz-'));
  try {
    for (const p of ['native', 'upstream/workflow-pdf/vendor/sbkim', 'upstream/workflow-pdf/sbkim']) { mkdirSync(join(tmp, dirname(p)), { recursive: true }); cpSync(join(root, p), join(tmp, p), { recursive: true }); }
    if (f.datei) { const t = readFileSync(join(tmp, f.datei), 'utf8'); if (t.split(f.alt).length !== 2) { console.log('TOT   ' + f.name); durch++; return; } writeFileSync(join(tmp, f.datei), t.replace(f.alt, () => f.neu)); }
    const r = await laufen([join(root, 'tools/native/test-netz.mjs')], { ...process.env, WURZEL: tmp });
    const rote = [...String(r.stdout).matchAll(/^✗ ROT: (.*)$/gm)].map(m => m[1]);
    if (f.gruen) { const gut = r.status === 0; console.log((gut ? 'GRÜN  ' : 'ROT   ') + f.name + (gut ? '' : ' — ' + (rote[0] || r.stderr).slice(0, 200))); if (!gut) durch++; return; }
    const da = rote.find(x => x.includes(f.soll)); if (r.status !== 0 && da) { gefangen++; console.log('gefangen ' + f.name + ' — ' + da.slice(0, 140)); } else { durch++; console.log((rote.length ? 'FALSCHER GRUND ' : 'DURCHGERUTSCHT ') + f.name + ' — ' + (rote[0] || '').slice(0, 160)); }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
// je Fall ein eigener Browser und eine eigene Kopie; ZUGLEICH=<n> (ab Werk 2)
const offen = FAELLE.filter(x => !nur || x.name.includes(nur));
await Promise.all(Array.from({ length: Number(process.env.ZUGLEICH) || 2 }, async () => { while (offen.length) await einer(offen.shift()); }));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`); process.exit(durch ? 1 : 0);
