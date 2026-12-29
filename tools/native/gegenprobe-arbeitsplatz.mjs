#!/usr/bin/env node
// Gegenprobe „Ein Arbeitsplatz, zwei Fragen“ (Klaus 2026-12-03): je Fall wird eine Korrektur in einer Wegwerf-Kopie zurückgenommen;
// tools/native/test-arbeitsplatz.mjs muss dann rot werden. Braucht WFP_CHROMIUM wie die Probe; JVM-Fälle zusätzlich TRESOR_JARS
// (junit:hamcrest, mit „:“ getrennt) und ANDROID_ALL_JAR, sonst werden sie ausgelassen und so gemeldet. NUR_FALL=<Teil des Titels>.
import { grundVon } from './gp-grund.mjs';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const P = 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/';
const faelle = [
  ['Kontrolle (ohne Fehler)', 'native/native-sicherung.js', "'use strict';", "'use strict';"],
  // Freigaben (Befund Private Brain Pro 1.0.67)
  ['Freigabe ohne Prüfung zurückgegeben', P + 'Freigaben.java', 'if (tree == null || inGebrauch(context, tree)) return false;', 'if (tree == null) return false;'],
  ['Sicherungsort gibt alte Freigabe direkt zurück', P + 'ProFilesPlugin.java', 'if (alt != null && !alt.equals(tree.toString())) Freigaben.zurueckgeben(getContext(), Uri.parse(alt));', 'if (alt != null && !alt.equals(tree.toString())) getContext().getContentResolver().releasePersistableUriPermission(Uri.parse(alt), Intent.FLAG_GRANT_READ_URI_PERMISSION);'],
  ['Sicherung zählt nicht als Teil', P + 'Freigaben.java', '{SicherungsOrt.PREFS, "baum"}, ', ''],
  ['ältere Ablagen zählen nicht', P + 'Freigaben.java', 'for (String id : orte.getStringSet("locations", Collections.emptySet())) {', 'for (String id : new java.util.HashSet<String>()) {'],
  ['Modellwahl ohne Schutz', 'native/native-sprache.mjs', "  if (schutz) { try { await V.modellwahlVorher({}); } catch { /* ohne Schutz wie bisher */ } }\n", ''],
  ['Modellwahl: Abbruch stellt nicht zurück', 'native/native-sprache.mjs', "catch (f) { if (schutz) { try { await V.modellwahlNachher({}); } catch { /* beim nächsten Start */ } }", 'catch (f) {'],
  ['Geräteschlüssel ohne Nachsehen neu angelegt', P + 'DocumentVault.java', 'if (!SchluesselBefund.fehltSicher(() -> store.containsAlias(deviceAlias), this::schluesselspeicherArbeitet, 200)) return (SecretKey) store.getKey(deviceAlias, null);', ''],
  ['Fenster belegt „Weiter“ erst nach dem Zeigen', P + 'ProVaultPlugin.java', '        dialog.show();\n        android.widget.Button done=', '        dialog.setOnShowListener(d->{});dialog.show();\n        android.widget.Button done='],
  // Pro-Tresor
  ['Name wieder frei gefragt', P + 'ProVaultPlugin.java', 'static final String HAUPTORDNER="Family_Projekt_de";', 'static final String HAUPTORDNER="Family-Projekt";'],
  ['Umzug wählt einen Ordner', P + 'ProVaultPlugin.java', '                einrichtenPruefen(call,tree,s,e,null);\n            }catch(Exception error){choosing.set(false);String code=code(error);call.reject(code,code);}\n        });\n    }\n    private static String pfadName', '                getActivity().runOnUiThread(()->tresorOrdnerWaehlen(call));\n            }catch(Exception error){choosing.set(false);String code=code(error);call.reject(code,code);}\n        });\n    }\n    private static String pfadName'],
  ['Ablage außerhalb: kein Hinweis', 'native/native-tresorordner.js', ":z.gewaehlt&&z.vorhanden&&z.pruefung==='OHNE_TRESOR'&&typeof api.tresorUmziehen==='function'?'aussen':'neu';", ":'neu';"],
  ['Umzug stellt ohne Kopieren um', 'native/native-tresorordner.js', 'await window.WFPNativeVault.selectLocation(r.state);', "await window.Capacitor.Plugins.WorkflowVault.completeMigration({location:r.state.location});location.reload();"],
  ['Ordner im Tresor entsteht, obwohl noch etwas wartet', 'native/native-tresorordner.js', 'if(await window.WFPNativeVault.wechselGesperrt?.())return;', ''],
  ['Umzug-Erklärung nicht hinter ⓘ', 'native/native-tresorordner.js', "for(const k of ['umziehenInfo','intro'])", "for(const k of ['intro'])"],
  // Sicherung
  ['Sicherung wieder über „Speichern unter“', 'native/native-sicherung.js', 'const s = ortDa() ? await files.sicherungSpeichern({ id }) : await files.save({ id });', 'const s = await files.save({ id });'],
  ['Datum der Sicherung nur im localStorage', 'native/pro-zeichen.js', "try { await mach('readwrite', s => s.put(iso, 'zuletzt')); return true; }", 'try { return true; }'],
  ['beim Start nicht nach dem Datum gesehen', 'native/native-sicherung.js', '  void stand.nachsehen().then(', '  void Promise.resolve(false).then('],
  ['Sicherung rechnet vor der Speicherwahl', 'native/native-sicherung.js', "      if (!ort?.gewaehlt) { ort = await ortWaehlen(dlg)", "      if (false) { ort = await ortWaehlen(dlg)"],
  ['gleicher Datenträger nicht gewarnt', 'native/native-sicherung.js', ": ort?.gleicherDatentraeger ? t('ortGleich') : '';", ": '';"],
  ['Sicherung: Ordner frei statt Speicherknöpfe', 'native/native-sicherung.js', '    for (const v of speicher) {\n      const gewaehlt', '    for (const v of []) {\n      const gewaehlt'],
  // Klaus' Gerätetest 1.0.23 (09.12.2026): angeschlossene USB-SSD fehlte als Knopf
  ['USB-SSD außerhalb der Liste fehlt wieder', 'native/native-sicherung.js', "if (dt && !weg && !speicher.some(v => gleich(v.id, dt))) speicher.push(", "if (false) speicher.push("],
  ['abgezogener Speicher bleibt als Knopf', 'native/native-sicherung.js', 'if (weg && dt) speicher = speicher.filter(v => !gleich(v.id, dt));', ''],
  ['Sicherung nach: nur Kennung statt Name', 'native/native-sicherung.js', "zeile.textContent = t('ortIst', { pfad: n + (rest ? ' › ' + rest : '') });", "zeile.textContent = t('ortIst', { pfad: t('extern') + '/' + (ort.pfad || '') });"],
  ['gewählter Speicher nicht markiert', 'native/native-sicherung.js', "b = knopf((gewaehlt ? '✓ ' : '') + name(v), los(v.id));", "b = knopf(name(v), los(v.id));"],
  ['Backup-Ordner überschreibt', P + 'SicherungsOrt.java', '            if (!a.gibtEs(pfad(ordner, kandidat))) return kandidat;', '            return kandidat;'],
  ['Tresor als Sicherungsort angenommen', P + 'SicherungsOrt.java', 'return gewaehlt.gibtEs(TRESOR_KOPF);', 'return false;'],
];

const nur = process.env.NUR_FALL;
const jvm = process.env.TRESOR_JARS && process.env.ANDROID_ALL_JAR;
let gefangen = 0, durch = 0, ausgelassen = 0;
for (const [titel, datei, alt, neu] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'arbeitsplatz-gp-'));
  try {
    for (const teil of ['android/app/src', 'native', 'tools', 'upstream', 'docs', 'windows/bridge', 'package.json']) cpSync(join(repo, teil), join(tmp, teil), { recursive: true });
    symlinkSync(join(repo, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER    ${titel}`); durch++; continue; }
    const geaendert = text.replace(alt, neu);
    if (!titel.startsWith('Kontrolle') && geaendert === text) { console.log(`OHNE WIRKUNG   ${titel}`); durch++; continue; }
    writeFileSync(join(tmp, datei), geaendert);
    let warum = '', rot = false, ausgabe = '';
    try {
      execFileSync('node', [join(tmp, 'tools/native/prepare-web.mjs')], { stdio: 'pipe', cwd: tmp });
      ausgabe = execFileSync('node', ['--test', '--test-reporter=tap', join(tmp, 'tools/native/test-arbeitsplatz.mjs')], { encoding: 'utf8', cwd: tmp, timeout: 400000 });
    } catch (e) { rot = true; ausgabe = String(e.stdout || ''); warum = grundVon(e); }
    // Ein Fall, den nur die JVM-Probe fangen kann, zählt ohne JVM nicht als Erfolg.
    if (!rot && !jvm && /# skipped [1-9]/.test(ausgabe)) { console.log(`AUSGELASSEN    ${titel} (nur JVM)`); ausgelassen++; continue; }
    if (titel.startsWith('Kontrolle')) { console.log(`${rot ? 'KONTROLLE ROT ' : 'KONTROLLE GRÜN'} ${titel}`); if (rot) durch++; continue; }
    console.log(`${rot ? 'GEFANGEN      ' : 'DURCHGERUTSCHT'} ${titel}${rot ? '  ← ' + warum : ''}`);
    rot ? gefangen++ : durch++;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht${ausgelassen ? ' · ' + ausgelassen + ' ausgelassen (ohne JVM)' : ''}`);
process.exit(durch ? 1 : 0);
