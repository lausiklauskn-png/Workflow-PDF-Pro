#!/usr/bin/env node
// Gegenprobe für den gemeinsamen Tresorordner: baut je einen Fehler in eine Wegwerf-Kopie der
// Quellen ein und verlangt, dass die JVM-Probe dann rot wird. Braucht javac/java und
// TRESOR_JARS=<Ordner mit junit-4.13.2.jar und hamcrest-core-1.3.jar>.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const main = join(repo, 'android/app/src/main/java/de/familyprojekt/tresor');
const test = join(repo, 'android/app/src/test/java/de/familyprojekt/tresor');
const jars = process.env.TRESOR_JARS;
if (!jars) { console.error('TRESOR_JARS fehlt'); process.exit(2); }
const cp = [join(jars, 'junit-4.13.2.jar'), join(jars, 'hamcrest-core-1.3.jar')];

const faelle = [
  ['Verbund: anderer Inhalt mit derselben Kennung erlaubt', 'Uebergaben.java', 'throw new IOException("TRESOR_UEBERGABE_KONFLIKT");', 'return;', 'ausgewählteUebergabenHinUndZurueck'],
  ['Verbund: Weitergabe gilt bereits als Empfang', 'Uebergaben.java', 'return tresor.marken(fach.slug,ziel).contains(e.id);', 'return true;', 'ausgewählteUebergabenHinUndZurueck'],
  ['Verbund: Original-Prüfsumme nicht kontrolliert', 'Uebergaben.java', 'if(bytes.length!=e.groesse || !sha(bytes).equals(e.sha256))', 'if(bytes.length!=e.groesse)', 'uebergabeGroessenGrenzeUndUnpassendePruefsumme'],
  ['PB-Eingang: falscher Empfänger', 'Fach.java', '"Eingang-Private-Brain", null, PRIVATE_BRAIN_APP', '"Eingang-Private-Brain", null, PRIVATE_BRAIN_V3_APP', 'privateBrainEingangUndGeleseneEmpfaengermarken'],
  ['PB-Eingang: Sendermarke gilt als Empfängerquittung', 'TresorOrdner.java', 'ablage.liste(VERWALTUNG + "/marken/" + lesendeApp)', 'ablage.liste(VERWALTUNG + "/marken/" + app)', 'privateBrainEingangUndGeleseneEmpfaengermarken'],
  ['PB-Eingang: fremde Markenkennung ungeprüft', 'TresorOrdner.java', 'Fach.appPruefen(lesendeApp);', '', 'privateBrainEingangUndGeleseneEmpfaengermarken'],
  ['Falsches Passwort schreibt etwas', 'TresorOrdner.java',
    '        for (String name : a.liste(VERWALTUNG)) {\n            if (!name.matches("kennwort-"',
    '        try (OutputStream spur = a.neu("spur-" + UUID.randomUUID())) { }\n        for (String name : a.liste(VERWALTUNG)) {\n            if (!name.matches("kennwort-"', 'falschesPasswort'],
  ['Alter Ersatzsatz bleibt gültig', 'TresorOrdner.java',
    'if (name.matches("(neu-)?ersatz-[a-f0-9]{8}\\\\.json") && !name.equals', 'if (false && !name.equals', 'ersatzschluessel'],
  ['Altes Passwort bleibt gültig', 'TresorOrdner.java',
    'if (name.matches("(neu-)?kennwort-" + UUID_MUSTER + "\\\\.json") && !pfad.equals(behalten))', 'if (false)', 'passwortAendern'],
  ['Einziehen schreibt ins Fach', 'TresorOrdner.java',
    '        fachSchluesselSchreiben(f, vorhandenerSchluessel);\n        byte[] gilt',
    '        fachSchluesselSchreiben(f, vorhandenerSchluessel);\n        try (OutputStream o = ablage.neu(f.ordner + "/umzug.txt")) { o.write(1); }\n        byte[] gilt', 'umzug'],
  ['Marke löscht die Datei im Eingang', 'TresorOrdner.java',
    '            ablage.ordner(markenOrdner());',
    '            for (Eintrag x : verzeichnis(slug)) if (x.id.equals(eintragId)) ablage.loeschen(f.ordner + "/" + x.verweis);\n            ablage.ordner(markenOrdner());', 'fremdesFach'],
  ['Jede App darf überall schreiben', 'Fach.java', 'return istUebergabe() || besitzer.equals(app);', 'return true;', 'fremdesFach'],
  // Zwei Sicherungen gegen das Zurückspielen eines alten Verzeichnis-Stands: die Nummer ist in der
  // Verschlüsselung gebunden UND steht im Inhalt. Erst ohne beide darf die Probe rot werden.
  ['Zurückspielen eines alten Stands nicht erkannt', 'TresorOrdner.java',
    'return aad(id, "verzeichnis", f.slug + "|" + schreiber + "|" + rev);', 'return aad(id, "verzeichnis", f.slug + "|" + schreiber);', 'manipulationen',
    [' || Json.zahl(d, "revision") != rev) throw', ') throw']],
  ['Prüfwert im Kopf nicht geprüft', 'TresorOrdner.java',
    'if (!MessageDigest.isEqual(pruefwert(haupt, id), erwartet)) { Arrays.fill(haupt, (byte) 0); throw fehler("TRESOR_BESCHAEDIGT"); }', '', 'manipulationen'],
  // Ort ändern (Umzug.java): nie überschreiben, jede Datei nachprüfen, Kopf zuletzt, kein Umzug in einen fremden Tresorordner.
  ['Umzug überschreibt am neuen Ort', 'Umzug.java',
    'if (neu.istOrdner(p) || !soll.equals(sha(neu, p))) throw TresorOrdner.fehler("TRESOR_UMZUG_KONFLIKT");', 'continue;', 'ortAendernUeberschreibtNie'],
  ['Umzug nimmt einen fremden Tresorordner', 'Umzug.java',
    'if (neu.gibtEs(TresorOrdner.KOPF) && !id.equals(TresorOrdner.kennung(neu))) throw TresorOrdner.fehler("TRESOR_UMZUG_FREMDER_TRESOR");', '', 'ortAendernUeberschreibtNie'],
  ['Umzug schreibt den Kopf zuerst', 'Umzug.java', '        aus.remove(TresorOrdner.KOPF);\n        aus.add(TresorOrdner.KOPF);', '        aus.remove(TresorOrdner.KOPF);\n        aus.add(0, TresorOrdner.KOPF);', 'ortAendernUeberschreibtNie'],
  ['Vermerk wird nicht beachtet', 'Umzug.java', 'if (alt.gibtEs(VERMERK)) throw TresorOrdner.fehler("TRESOR_UMZUG_SCHON_UMGEZOGEN");', '', 'ortAendernKopiert'],
  ['Übergabefach liest nur einen Schreiber', 'TresorOrdner.java',
    'for (String schreiber : Fach.APPS) if (ablage.istOrdner', 'for (String schreiber : java.util.Collections.singletonList(app)) if (ablage.istOrdner', 'uebergabefach'],
  // Fach „profile“ (2026-11-14): je App die neueste, gleicher Inhalt schreibt nichts, Prüfsumme, Grenze.
  ['Profil: älteste statt neueste Fassung', 'Profile.java', 'if (da == null || e.datum > da.datum)', 'if (da == null || e.datum < da.datum)', 'profileGemeinsam'],
  ['Profil: gleicher Inhalt schreibt neu', 'Profile.java', 'if (neueste != null && summe.equals(neueste.sha256) && neueste.groesse == daten.length) return neueste;', '', 'profileGemeinsam'],
  ['Profil: Prüfsumme nicht kontrolliert', 'Profile.java', 'if (b.length != e.groesse || !sha(b).equals(e.sha256))', 'if (b.length != e.groesse)', 'profileGemeinsam',
    ['try (InputStream in = tresor.oeffnen(fach(), e)) { b = begrenzt(in); }', 'try (InputStream in = tresor.oeffnen(fach(), e)) { b = begrenzt(in); } catch (IOException x) { b = new byte[(int) e.groesse]; }']],
  ['Profil: keine Größengrenze', 'Profile.java', 'if (daten == null || daten.length == 0 || daten.length > MAX_BYTES)', 'if (daten == null)', 'profileGemeinsam'],
  // App öffnen mit Ziel (fp_oeffnen, aus BookLedgerPro übernommen 2026-12-09): kaputter oder zu großer Auftrag startet nichts.
  ['App-Auftrag: ohne „art“ angenommen', 'AppAufruf.java', 'if (!(art instanceof String) || ((String) art).isEmpty() || ((String) art).length() > 40)', 'if (art != null && !(art instanceof String))', 'kaputtOderZuGrossWirdAbgewiesen'],
  ['App-Auftrag: keine Größengrenze', 'AppAufruf.java', 'if (auftrag.length() > MAX_ZEICHEN || auftrag.getBytes(StandardCharsets.UTF_8).length > 4 * MAX_ZEICHEN) throw new IOException("APP_AUFTRAG_UNGUELTIG");', '', 'kaputtOderZuGrossWirdAbgewiesen'],
  // Gemerkte Ordnerlisten im SAF-Weg (DokumentAblage.java, 2026-12-25): schnell, aber nie veraltet.
  ['Verzeichnis: gemerkte Datei nicht bestätigt', 'DokumentAblage.java', 'if (oben != null && stimmt(k, oben)) {', 'if (oben != null) {', 'fremdeAppLoeschtErsetztOderBenenntUm'],
  ['Verzeichnis: Bestätigung ohne Namen', 'DokumentAblage.java', 'jetzt != null && k.name.equals(jetzt.name)', 'jetzt != null', 'fremdeAppLoeschtErsetztOderBenenntUm'],
  ['Verzeichnis: Fehltreffer nicht frisch nachgesehen', 'DokumentAblage.java', '        return frisch(pfad);\n    }\n\n    private String finden', '        return namen != null && k == null ? null : frisch(pfad);\n    }\n\n    private String finden', 'fremdeAppLegtMittendrinAn'],
  ['Verzeichnis: Verschwundenes beim Öffnen nicht neu gesucht', 'DokumentAblage.java', 'if (pfad.isEmpty()) throw weg;', 'if (true) throw weg;', 'zwischenNachsehenUndOeffnenErsetzt'],
  ['Verzeichnis: gemerkter Ordner nicht bestätigt', 'DokumentAblage.java', 'if (stimmt(da, oben)) bestaetigt', 'if (true) bestaetigt', 'ersetzterOrdnerWirdNeuGesucht', ['versuch == 0 && !pfad', 'versuch < 0 && !pfad']],
  ['Verzeichnis: mittendrin ersetzter Ordner nicht neu gesucht', 'DokumentAblage.java', 'versuch == 0 && !pfad', 'versuch < 0 && !pfad', 'ersetzterOrdnerWirdNeuGesucht'],
  ['Verzeichnis: Ort nicht bestätigt (Ordner)', 'DokumentAblage.java', ' && elternKennung.equals(speicher.elternVon(k.kennung))', '', 'verschobenerOrdnerGiltNichtMehr'],
  ['Verzeichnis: Ort nicht bestätigt (Datei)', 'DokumentAblage.java', ' && elternKennung.equals(speicher.elternVon(k.kennung))', '', 'verschobeneDateiGiltNichtMehr'],
  ['Verzeichnis: Weg über dem Ordner nicht bestätigt', 'DokumentAblage.java', 'String oben = ordnerKennung(eltern(pfad)); // zuerst', 'String oben = eltern(pfad).isEmpty() ? wurzel : ordner.get(eltern(pfad)).kennung; // zuerst', 'verschobenerOrdnerGiltNichtMehr'],
  ['Verzeichnis: unbekannter Ort gilt als bestätigt', 'DokumentAblage.java', 'elternKennung.equals(speicher.elternVon(k.kennung))', '(speicher.elternVon(k.kennung) == null || elternKennung.equals(speicher.elternVon(k.kennung)))', 'speicherOhneOrtsangabeBleibtRichtig'],
  ['Stand: direkt unter seinem Namen geschrieben', 'TresorOrdner.java', 'String zwischen = ordner + "/neu-" + neu.substring(2);', 'String zwischen = ordner + "/v-" + nr + UUID.randomUUID() + ".fpt";', 'hartBeendetMittenImSenden'],
  ['Stand: Zurückfallen ohne Erlaubnis', 'TresorOrdner.java', 'if (!heilen) throw fehler("TRESOR_BESCHAEDIGT");', '', 'geheiltWirdNurEngUndNieStill'],
  ['Stand: Zurückfallen ohne Hinweis', 'TresorOrdner.java', 'hinweise.put((String) h.get("schluessel"), h);', '', 'geheiltWirdNurEngUndNieStill'],
  ['Stand: weiter zurück als einen Stand', 'TresorOrdner.java', 'if (beiseiteKopie(verzeichnisOrdner(f, schreiber), namen.get(i)) == null) throw fehler("TRESOR_BESCHAEDIGT");', '', 'geheiltWirdNurEngUndNieStill'],
  ['Stand: abgezogener Speicher heißt beschädigt', 'TresorOrdner.java', 'if (!ablage.gibtEs(KOPF)) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");', '', 'geheiltWirdNurEngUndNieStill'],
  ['Stand: beiseitegelegt, bevor der neue steht', 'TresorOrdner.java', 'String zwischen = ordner + "/neu-" + neu.substring(2);', 'if (alt.unlesbar != null) beiseitelegen(f, ordner, alt.unlesbar);\n        String zwischen = ordner + "/neu-" + neu.substring(2);', 'hartBeendetBeimHeilen'],
  ['Stand: dasselbe, Schreiben scheitert', 'TresorOrdner.java', 'String zwischen = ordner + "/neu-" + neu.substring(2);', 'if (alt.unlesbar != null) beiseitelegen(f, ordner, alt.unlesbar);\n        String zwischen = ordner + "/neu-" + neu.substring(2);', 'scheitertDasSchreibenBleibtDerFehlerSichtbar'],
  ['Stand: halbe Datei gelöscht statt beiseitegelegt', 'TresorOrdner.java', 'try { beiseitelegen(f, ordner, n); }', 'try { verwaltungLoeschen(ordner + "/" + n); }', 'hartBeendetBeimHeilen'],
  ['Stand: halbe Kopie gilt als beiseitegelegt', 'TresorOrdner.java', 'if (Arrays.equals(ablage.lesen(ordner + "/" + stand, ROH_MAX), ablage.lesen(ordner + "/" + n, ROH_MAX))) return n;', 'return n;', 'hartBeendetBeimHeilen'],
  ['Stand: unlesbarer als alter Stand gelöscht', 'TresorOrdner.java', 'if (lesbar(f, namen.get(i))) verwaltungLoeschen', 'if (true) verwaltungLoeschen', 'hartBeendetBeimHeilen'],
  ['Stand: überdeckter unlesbarer nicht genannt', 'TresorOrdner.java', 'if (!fachBekannt(f.slug)) continue;\n                for (String n : staende', 'if (true) continue;\n                for (String n : staende', 'hartBeendetBeimHeilen'],
  ['Stand: gerade geschriebener gilt als beschädigt', 'TresorOrdner.java', 'if (versuch == 0) { if (unlesbar) warten(); continue; }', 'if (versuch == 0 && fehlt) continue;', 'eineAndereAppSchreibtGerade'],
  ['Stand: laufende Zwischendatei gelöscht', 'TresorOrdner.java', 'Long.parseLong(n.substring(4, 24)) < rev)', 'Long.parseLong(n.substring(4, 24)) <= rev)', 'eineAndereAppSchreibtGerade'],
  ['Stand: verändert heißt abgeschnitten', 'StandBefund.java', 'return fertig ? VERAENDERT : ABGESCHNITTEN;', 'return ABGESCHNITTEN;', 'abgeschnittenUndVeraendert'],
  ['Stand: gelesener beim Schreiben nicht geprüft', 'TresorOrdner.java', 'if (!nochAktuell(f, alt)) {', 'if (false) {', 'aendertSichDerStand'],
  ['Stand: inzwischen lesbarer trotzdem übergangen', 'TresorOrdner.java', 'return alt.unlesbar == null || !lesbar(f, alt.unlesbar);', 'return true;', 'aendertSichDerStand'],
  ['Umbenennen: gemeldeter Fehler geglaubt', 'DokumentAblage.java', 'if (neuerNameDa != alterNameDa) return neuerNameDa;', 'if (true) return false;', 'umbenennenGelingtMeldetAberFehler'],
  ['Umbenennen: Brief gelöscht, obwohl ein Stand ihn nennt', 'TresorOrdner.java', 'if (!genannte(f).contains(e.verweis))', 'if (ablage.gibtEs(pfad))', 'umbenennenGelingtMeldetAberFehler'],
  ['Umbenennen: Aufräumen sieht wie ein Fehler aus', 'TresorOrdner.java', 'try { aufraeumen(f, ordner, alt, rev); } catch (IOException bleibt) { /* beim nächsten Schreiben wieder */ }', 'aufraeumen(f, ordner, alt, rev);', 'umbenennenGelingtMeldetAberFehler'],
  ['Ohne Eintrag: noch einmal gesendet = neue Datei', 'Uebergaben.java', 'if(da!=null) return', 'if(false) return', 'ohneEintragWirdGenannt'],
  ['Ohne Eintrag: Quittung nicht genannt', 'TresorOrdner.java', 'm.put("quittiert", quittiert.contains(nr));', 'm.put("quittiert", false);', 'ohneEintragWirdGenannt'],
  ['Ohne Eintrag: quittiert, aber anderer Inhalt', 'TresorOrdner.java', 'if (!gleich) throw fehler("TRESOR_UEBERGABE_KONFLIKT"); return verweis;', 'if (gleich) return verweis;', 'ohneEintragWirdGenannt'],
  ['Kennwort: direkt unter seinem Namen geschrieben', 'TresorOrdner.java', '            ganzSchreiben(pfad, utf8(Json.schreiben(platz)));', '            neuSchreiben(pfad, utf8(Json.schreiben(platz)));', 'passwortAendernHartBeendet'],
  ['Kennwort: halber Platz sperrt aus', 'TresorOrdner.java', 'unlesbar = true; continue; }', 'throw e; }', 'halberKennwortPlatz'],
  ['Kennwort: vertippt heißt beschädigt', 'TresorOrdner.java', 'throw new PasswortFalsch(unlesbar);', 'if (unlesbar) throw fehler("TRESOR_BESCHAEDIGT"); throw new PasswortFalsch(false);', 'halberKennwortPlatz'],
  ['Stand: halbe Kopie bleibt bei vollem Speicher', 'TresorOrdner.java', 'if (!gut) try { ablage.loeschen(ziel); }', 'if (false) try { ablage.loeschen(ziel); }', 'vollerSpeicher'],
  ['Stand: bei vollem Speicher das Original gelöscht', 'TresorOrdner.java', 'if (!gut) try { ablage.loeschen(ziel); }', 'if (!gut) try { ablage.loeschen(ziel); ablage.loeschen(ordner + "/" + stand); }', 'vollerSpeicher'],
  ['Stand: wieder unlesbar bleibt still', 'TresorOrdner.java', 'if (!schreiber.equals(app)) gemeldet.removeIf', 'if (false) gemeldet.removeIf', 'wiederUnlesbarWirdWiederGemeldet'],
  ['Stand: erledigter Hinweis bleibt stehen', 'TresorOrdner.java', 'if (!schreiber.equals(app)) hinweise.keySet()', 'if (false) hinweise.keySet()', 'hinweisEinerAnderenApp'],
  ['Fach-Schlüssel: direkt unter seinem Namen', 'TresorOrdner.java', 'steht = ablage.gibtEs(pfad); if (!steht && ablage.umbenennen(zwischen, name)) { steht = true; selbstAngelegt.remove(zwischen); }', 'steht = ablage.gibtEs(pfad) && false;', 'neuesFachHartBeendet'],
  ['Fach-Schlüssel: der selbst erzeugte wird benutzt', 'TresorOrdner.java', '        try { fachSchluesselSchreiben(f, neu); } finally { Arrays.fill(neu, (byte) 0); }\n', '        fachSchluesselSchreiben(f, neu); fachSchluessel.put(f.slug, neu); if (neu != null) return;\n', 'zweiAppsLegenDasselbeFachAnGenauEinSchluessel'],
  ['Fach-Schlüssel: beim direkten Anlegen gilt die fremde Datei als Fehler', 'TresorOrdner.java', 'if ("TRESOR_DATEI_DA".equals(e.getMessage())) return; throw e; }\n        try (OutputStream out = dauerhaft(neu))', 'throw e; }\n        try (OutputStream out = dauerhaft(neu))', 'zweiAppsLegenDasselbeFachAnGenauEinSchluessel'],
  ['Fach leer: fehlender Schlüssel immer neu', 'TresorOrdner.java', 'if (!da && !fachLeer(f)) {', 'if (false) {', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach leer: Dateien im Fach übersehen', 'TresorOrdner.java', 'if (!ohneTresorDatei(f.ordner, 20) || !', 'if (!', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach leer: Stände übersehen', 'TresorOrdner.java', 'if (!ohneTresorDatei(f.ordner, 20) || !ohneTresorDatei(VERWALTUNG + "/verzeichnis/" + f.slug, 20)) return false;', 'if (!ohneTresorDatei(f.ordner, 20)) return false;', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach leer: Quittungen übersehen', 'TresorOrdner.java', 'if (n.startsWith(f.slug + "--")) return false;', '{ }', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach leer: nicht erreichbar gilt als leer', 'TresorOrdner.java', '        for (String n : ablage.liste(ordner)) {\n            String k', '        List<String> da; try { da = ablage.liste(ordner); } catch (IOException e) { da = new ArrayList<>(); }\n        for (String n : da) {\n            String k', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach leer: jede fremde Datei zählt', 'TresorOrdner.java', 'if (k.contains(".fpt") || k.matches', 'if (!ablage.istOrdner(ordner + "/" + n) || k.matches', 'fremdeDateienImNeuenFachSperrenNicht'],
  ['Fach leer: verschlüsselter Brief zählt nicht', 'TresorOrdner.java', 'if (k.contains(".fpt") || k.matches', 'if (k.matches', 'fremdeDateienImNeuenFachSperrenNicht'],
  ['Fach leer: Unterordner übersehen', 'TresorOrdner.java', 'if (ablage.istOrdner(ordner + "/" + n) && (tiefe', 'if (false && (tiefe', 'fremdeDateienImNeuenFachSperrenNicht'],
  ['Fach leer: Schlüsseldatei im Fach übersehen', 'TresorOrdner.java', ' || k.contains("fach-") && k.contains(".json")', '', 'fremdeDateienImNeuenFachSperrenNicht'],
  ['Fach leer: unlesbarer Ordner auf der Platte gilt als leer', 'DateiAblage.java', 'if (!f.isDirectory()) return', 'if (true) return', 'fehlenderSchluesselNurBeiLeeremFachNeu'],
  ['Fach-Schlüssel: ausgetauscht, trotzdem mit dem gemerkten', 'TresorOrdner.java', 'if (MessageDigest.isEqual(da, jetzt)) return jetzt;', 'if (da != null) return da.clone();', 'schluesseldateiAendertSichMittenInDerSitzung'],
  ['Fach-Schlüssel: vor dem Verzeichnis nicht verglichen', 'TresorOrdner.java', 'byte[] roh) throws IOException {\n        byte[] k = schluesselZumSchreiben(f);', 'byte[] roh) throws IOException {\n        byte[] k = fachSchluessel(f.slug);', 'schluesseldateiAendertSichMittenInDerSitzung'],
  ['Fach-Schlüssel: vor der Datei nicht verglichen', 'TresorOrdner.java', 'ablage.ordner(ordner);\n            byte[] k = schluesselZumSchreiben(f);', 'ablage.ordner(ordner);\n            byte[] k = fachSchluessel(f.slug);', 'schluesseldateiAendertSichMittenInDerSitzung'],
  ['Kopf: Lesefehler danach löscht den Passwort-Platz', 'TresorOrdner.java', 'if (t.keinEigenerKopf()) for', 'for', 'lesefehlerNachDemKopf'],
  ['Kopf: unlesbar gilt als keiner', 'TresorOrdner.java', 'catch (IOException unklar) { return false; }\n    }\n\n    /**\n     * Code', 'catch (IOException unklar) { return true; }\n    }\n\n    /**\n     * Code', 'lesefehlerNachDemKopf'],
  ['Kopf: der einer anderen App gilt als eigener', 'TresorOrdner.java', 'if (!id.equals(kennung(a))) throw fehler("TRESOR_DA");', '', 'zweiAppsLegenDenTresorAnGenauEinKopf'],
  ['Sammeln: je Brief ein Stand', 'Uebergaben.java', 'PAKET_BRIEFE = 50', 'PAKET_BRIEFE = 1', 'sammelSendenInPaeckchenMitJeEinemStand'],
  ['Sammeln: nicht nach Größe geteilt', 'Uebergaben.java', ' && summe<paketBytes;', ';', 'sammelSendenInPaeckchenMitJeEinemStand'],
  ['Sammeln: ungültiger Brief hält alle auf', 'Uebergaben.java', 'if(!tresor.geht(fach)) { weiter=false; break; }', 'weiter=false; break;', 'sammelSendenInPaeckchenMitJeEinemStand'],
  ['Sammeln: Pfad der Quelle im Grund', 'Uebergaben.java', 't!=null&&t.startsWith("TRESOR_")?t:sonst', 't', 'sammelSendenInPaeckchenMitJeEinemStand'],
  ['Sammeln: gleiche Kennung in der Liste zweimal', 'Uebergaben.java', 'neue.add(e); da.put(b.id,e);', 'neue.add(e);', 'sammelSendenInPaeckchenMitJeEinemStand', ['if(e.verweis.startsWith(ordner)) return e;', '{ }']],
  ['Sammeln: Abbrechen verwirft Fertiges', 'Uebergaben.java', 'weiter=eintragen(fach,neue,wer,aus) && weiter;', 'if(!weiter && tresor.geht(fach)) return false; weiter=eintragen(fach,neue,wer,aus) && weiter;', 'sammelSendenAbbrechenUndFehlerDesTresors'],
  ['Sammeln: gescheitertes Päckchen bleibt liegen', 'Uebergaben.java', '            tresor.nichtEingetrageneLoeschen(fach,rest,new java.util.IdentityHashMap<>());', '', 'sammelSendenAbbrechenUndFehlerDesTresors'],
  ['Sammeln: gescheiterter Brief heißt offen', 'Uebergaben.java', 'if(falsch!=null) setzen(aus.get(x.getKey()),FEHLER,null,falsch); else', 'if(falsch==null)', 'sammelSendenAbbrechenUndFehlerDesTresors'],
  ['Sammeln: jeder Brief sofort eingetragen', 'Uebergaben.java', 'neue.add(e); da.put(b.id,e);', 'neue.add(e); da.put(b.id,e); tresor.eintragenVersuchen(fach,neue,Uebergaben::gleicheKennung);', 'sammelSendenInPaeckchenMitJeEinemStand'],
  ['Sammeln: eingetragen, bevor die Datei da ist', 'Uebergaben.java', 'e=schreiben(fach,b.id,b.name,b.mime,meta,bytes,pruefsumme);\n', 'e=schreiben(fach,b.id,b.name,b.mime,meta,bytes,pruefsumme); if(neue.isEmpty()) tresor.eintragenVersuchen(fach,java.util.Collections.singletonList(e),Uebergaben::gleicheKennung);\n', 'sammelSendenHartBeendet'],
  ['Sammeln: vorhandene Datei nicht wieder genommen', 'Uebergaben.java', 'if(da!=null) return tresor.vorhandeneDatei(fach,da,name,mime,meta);', '', 'sammelSendenHartBeendet'],
  ['Quittung: Wiederholen löscht die gültige Marke', 'TresorOrdner.java', 'OutputStream neu = ablage.neu(pfad); // liegt', 'OutputStream neu; try { neu = ablage.neu(pfad); } catch (IOException e) { eigeneNeueLoeschen(pfad); throw e; } // liegt', 'quittungUeberstehtDasWiederholen', ['finally { selbstAngelegt.remove(pfad); } // auch', 'finally { } // auch']],
  ['Aufräumen: nur einmal nachgesehen', 'TresorOrdner.java', 'if (!genannte(f).contains(e.verweis))', 'if (einmal[0] == null) einmal[0] = genannte(f); if (!einmal[0].contains(e.verweis))', 'aufraeumenSiehtVorJederDateiFrischNach', ['Map<Eintrag, Eintrag> gilt) {\n        for (Eintrag e : neue) {', 'Map<Eintrag, Eintrag> gilt) {\n        @SuppressWarnings("unchecked") Set<String>[] einmal = new Set[1];\n        for (Eintrag e : neue) {']],
  ['Speicher voll: nur am Text erkannt', 'Uebergaben.java', '||tresor.platzFehlt(bytes+PLATZ_RESERVE)', '', 'speicherVollOhneBekanntenText'],
  ['Speicher voll: jeder Schreibfehler heißt voll', 'TresorOrdner.java', 'return frei >= 0 && frei < bytes;', 'return true;', 'speicherVollOhneBekanntenText'],
  ['Zwei Fenster: eingetragene Datei gelöscht', 'TresorOrdner.java', 'if (!genannte(f).contains(e.verweis))', 'if (ablage.gibtEs(pfad))', 'zweiFensterSendenDasselbe'],
  ['Zwei Fenster: Kennung am frischen Stand nicht verglichen', 'Uebergaben.java', 'if(e.verweis.startsWith(ordner)) return e;', '{ }', 'zweiFensterSendenDasselbe'],
  ['Zwei Fenster: anderer Inhalt gilt als schon da', 'Uebergaben.java', 'return gleich?null:"TRESOR_UEBERGABE_KONFLIKT";', 'return null;', 'zweiFensterSendenDasselbe'],
  ['Zwei Fenster: verschwundene Datei eingetragen', 'TresorOrdner.java', 'if (da == null && ablage.gibtEs(f.ordner + "/" + e.verweis))', 'if (da == null)', 'zweiFensterSendenDasselbe'],
  ['Zwei Fenster: überzählige Datei bleibt liegen', 'TresorOrdner.java', '        nichtEingetrageneLoeschen(f, neue, gilt);\n        return gilt;', '        return gilt;', 'zweiFensterSendenDasselbe'],
  ['Sammeln: ein gestörter Brief hält die anderen auf', 'Uebergaben.java', 'if(!tresor.geht(fach)) { weiter=false; break; }', 'if(gelesen) { weiter=false; break; }', 'einGestoerterBriefHaeltDieAnderenNichtAuf'],
  ['Speicher voll: Quelle ist schuld', 'Uebergaben.java', 'setzen(m,FEHLER,null,gelesen?tresorGrund(e,groesse):grund(e,"TRESOR_UEBERGABE_QUELLE"));', 'setzen(m,FEHLER,null,grund(e,"TRESOR_UEBERGABE_QUELLE"));', 'speicherVollBehaeltDasGeschriebene'],
  ['Speicher voll: Geschriebenes geht verloren', 'Uebergaben.java', 'int behalten=voll?teil.size()/2:0;', 'int behalten=0;', 'speicherVollBehaeltDasGeschriebene'],
  ['Gesperrt: Datei schreiben ohne Prüfung', 'TresorOrdner.java', '            offen();\n            String ordner = f.ordner + (unterordner', '            String ordner = f.ordner + (unterordner', 'gesperrtOderGescheitertNurVersuchtesHeisstFehler'],
  ['Gesperrt: nichts versucht heißt trotzdem Fehler', 'Uebergaben.java', 'aus.get(i[0]).put("grund",tresorGrund(e,0)); return false;', 'setzen(aus.get(i[0]),FEHLER,null,tresorGrund(e,0)); return false;', 'gesperrtOderGescheitertNurVersuchtesHeisstFehler'],
  ['Sammeln: nicht versuchter Brief heißt Fehler', 'Uebergaben.java', 'return weg.isEmpty();', 'for(Map<String,Object> m:aus) if(!weg.isEmpty() && OFFEN.equals(m.get("stand"))) { setzen(m,FEHLER,null,"TRESOR_NICHT_VERFUEGBAR"); break; }\n        return weg.isEmpty();', 'gesperrtOderGescheitertNurVersuchtesHeisstFehler'],
  ['Sammeln: Fehler der Anzeige verwirft Fertiges', 'Uebergaben.java', 'if(!weiter || abbruch!=null) break;', 'if(abbruch!=null) throw abbruch; if(!weiter) break;', 'gesperrtOderGescheitertNurVersuchtesHeisstFehler'],
  ['Lies-mich: geänderte Datei ersetzt', 'Hauptordner.java', 'if (!java.util.Arrays.equals(da, alt)) return false;', '', 'liesMichEntstehtNurImTresorUndBleibtUnveraendert'],
  ['Lies-mich: alter Text bleibt', 'Hauptordner.java', '            haupt.loeschen(LIES_MICH);\n', '            if (da.length > 0) return false;\n', 'liesMichEntstehtNurImTresorUndBleibtUnveraendert'],
  ['Quittung: „war schon da“ geht verloren', 'TresorOrdner.java', 'if (schonDa != null) m.put("schonDa", schonDa);', '', 'sammelQuittierenUndSchonDa'],
  ['Quittung: nicht gesagt gilt als nein', 'Uebergaben.java', 'if(m.get("schonDa") instanceof Boolean) aus.put("schonDa",m.get("schonDa"));', 'aus.put("schonDa",Boolean.TRUE.equals(m.get("schonDa")));', 'sammelQuittierenUndSchonDa'],
  ['Quittung: Inhalt aus der Sendermarke gelesen', 'TresorOrdner.java', 'jsonLesen(ablage, VERWALTUNG + "/marken/" + lesendeApp', 'jsonLesen(ablage, VERWALTUNG + "/marken/" + app', 'sammelQuittierenUndSchonDa'],
  ['Quittung: halbe gilt als Fehler', 'TresorOrdner.java', 'if ("TRESOR_BESCHAEDIGT".equals(e.getMessage())) return new LinkedHashMap<>(); throw e;', 'throw e;', 'sammelQuittierenUndSchonDa'],
  ['Quittung: Prüfsumme beim Sammeln ungeprüft', 'Uebergaben.java', '        if(!e.sha256.equals(erwarteteSumme)) throw new IOException("TRESOR_UEBERGABE_PRUEFSUMME");', '', 'sammelQuittierenUndSchonDa'],
  ['Quittung: nach verlorenem Tresor weiter', 'Uebergaben.java', 'if(!tresor.geht(fach)) return aus;', '', 'sammelQuittierenUndSchonDa'],
  ['Abbruch: alte Stände vor dem neuen gelöscht', 'TresorOrdner.java', 'String zwischen = ordner + "/neu-" + neu.substring(2);', 'for (String weg : staende(f, app)) verwaltungLoeschen(ordner + "/" + weg);\n        String zwischen = ordner + "/neu-" + neu.substring(2);', 'hartBeendetMittenImSenden'],
  ['Verzeichnis: Name nach dem Anlegen nicht geprüft', 'DokumentAblage.java', 'if (probe == null || !name.equals(probe.name)) {', 'if (probe == null) {', 'gleichzeitigAngelegterNameWirdNichtBehalten'],
  ['Verzeichnis: vorhandene Datei überschrieben', 'DokumentAblage.java', 'if (suchen(pfad) != null) throw fehler("TRESOR_DATEI_DA");', '', 'nieUeberschreibenAuchOhneNummerierung'],
  ['Verzeichnis: nach dem Anlegen ganzer Ordner', 'DokumentAblage.java', 'Kind probe = speicher.eines(kennung);', 'Kind probe = null;', 'anlegenFragtNurDasEineDokument'],
  ['Verzeichnis: nichts gemerkt', 'DokumentAblage.java', 'gelistet.put(pfad, namen);', '', 'einVorgangListetDenOrdnerNurEinmal'],
  ['Verzeichnis: über den Vorgang hinaus gemerkt', 'DokumentAblage.java', 'gelistet.clear(); bestaetigt.clear();', '', 'einVorgangListetDenOrdnerNurEinmal'],
  ['Verzeichnis: Eigenes nicht mitgeführt', 'DokumentAblage.java', 'if (namen != null) namen.put(name, neu);', '', 'anlegenFragtNurDasEineDokument'],
  ['Verzeichnis: Unterordner nicht gemerkt', 'DokumentAblage.java', 'Kind alt = ordner.put(p, c);', 'Kind alt = null;', 'uebergabeMitVielenMarken'],
  ['Verzeichnis: Quittung sieht doppelt nach', 'TresorOrdner.java', '            ablage.ordner(markenOrdner());', '            if (ablage.gibtEs(pfad)) return;\n            ablage.ordner(markenOrdner());', 'uebergabeMitVielenMarken'],
];

let gefangen = 0, durch = 0;
const nur = process.env.NUR_FALL;
for (const [titel, datei, alt, neu, erwartet, zweiter] of faelle) {
  if (nur && !titel.includes(nur)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'tresor-gp-'));
  try {
    const src = join(tmp, 'src'); mkdirSync(src);
    for (const d of [main, test]) for (const n of readdirSync(d)) if (n.endsWith('.java') && n !== 'SafAblage.java') writeFileSync(join(src, n), readFileSync(join(d, n)));
    const text = readFileSync(join(src, datei), 'utf8');
    if (!text.includes(alt)) { console.log(`TOTER ANKER  ${titel}`); durch++; continue; }
    let geaendert = text.replace(alt, neu);
    if (zweiter) {
      if (!geaendert.includes(zweiter[0])) { console.log(`TOTER ANKER  ${titel} (zweiter)`); durch++; continue; }
      geaendert = geaendert.replace(zweiter[0], zweiter[1]);
    }
    writeFileSync(join(src, datei), geaendert);
    const cls = join(tmp, 'cls'); mkdirSync(cls);
    execFileSync('java', ['com.sun.tools.javac.Main', '-encoding', 'UTF-8', '-nowarn', '-d', cls, '-cp', cp.join(delimiter), ...readdirSync(src).map(n => join(src, n))], { stdio: 'pipe' });
    let ausgabe = '';
    try { execFileSync('java', ['-cp', [cls, ...cp].join(delimiter), 'org.junit.runner.JUnitCore', 'de.familyprojekt.tresor.TresorOrdnerTest', 'de.familyprojekt.tresor.AppAufrufTest', 'de.familyprojekt.tresor.DokumentAblageTest', 'de.familyprojekt.tresor.HauptordnerTest'], { stdio: 'pipe' }); }
    catch (e) { ausgabe = String(e.stdout); }
    if (ausgabe && new RegExp(`\\) ${erwartet}`).test(ausgabe)) { console.log(`gefangen     ${titel}`); gefangen++; }
    else { console.log(`DURCHGERUTSCHT ${titel}${ausgabe ? ' (rot, aber nicht in ' + erwartet + ')' : ''}`); durch++; }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
