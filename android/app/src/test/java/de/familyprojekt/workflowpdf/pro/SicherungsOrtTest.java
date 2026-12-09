package de.familyprojekt.workflowpdf.pro;

import de.familyprojekt.tresor.DateiAblage;
import de.familyprojekt.tresor.Hauptordner;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.HashSet;
import org.junit.Test;
import static org.junit.Assert.*;

/**
 * „Wohin sicherst du?“ und Freigaben (Klaus 2026-12-03, Plan „Ein Arbeitsplatz, zwei Fragen“) am nachgestellten Ordner:
 * fester Backup-Ordner, nie überschrieben, nachgelesen · der Tresor ist kein Sicherungsort · Datenträger-Vergleich ·
 * eine Freigabe, die ein anderer Teil braucht, gilt als „in Gebrauch“ · fester Name des Pro-Tresors ist gültig.
 */
public final class SicherungsOrtTest {
    static File leer() throws IOException { File d = Files.createTempDirectory("sicherung").toFile(); d.deleteOnExit(); return d; }
    static File datei(String inhalt) throws IOException { File f = File.createTempFile("wfps", ".tmp"); f.deleteOnExit(); Files.write(f.toPath(), inhalt.getBytes(StandardCharsets.UTF_8)); return f; }

    @Test public void legtDenFestenOrdnerAnUndUeberschreibtNie() throws Exception {
        File speicher = leer(); DateiAblage a = new DateiAblage(speicher);
        String ordner = SicherungsOrt.ordnerPfad("SSD");
        assertEquals(SicherungsOrt.ORDNER, ordner);
        assertEquals("S.wfps", SicherungsOrt.speichern(a, ordner, "S.wfps", datei("eins")));
        assertEquals("S (2).wfps", SicherungsOrt.speichern(a, ordner, "S.wfps", datei("zwei")));
        assertEquals("eins", new String(Files.readAllBytes(new File(speicher, ordner + "/S.wfps").toPath()), StandardCharsets.UTF_8));
        assertEquals("zwei", new String(Files.readAllBytes(new File(speicher, ordner + "/S (2).wfps").toPath()), StandardCharsets.UTF_8));
        // Nur der eine Ordner entsteht im gewählten Speicher.
        assertEquals(new HashSet<>(Arrays.asList(SicherungsOrt.ORDNER)), new HashSet<>(Arrays.asList(speicher.list())));
    }
    @Test public void derBackupOrdnerSelbstGewaehltBekommtKeinenUnterordner() {
        assertEquals("", SicherungsOrt.ordnerPfad(SicherungsOrt.ORDNER));
        assertEquals("", SicherungsOrt.pfad("", "x").replace("x", ""));
    }
    @Test public void derTresorIstKeinSicherungsort() throws Exception {
        File t = leer(); Files.write(new File(t, "tresorordner.json").toPath(), "{}".getBytes(StandardCharsets.UTF_8));
        assertTrue(SicherungsOrt.istTresor(new DateiAblage(t)));
        assertFalse(SicherungsOrt.istTresor(new DateiAblage(leer())));
    }
    @Test public void datentraegerAusDerKennung() {
        assertEquals("primary", SicherungsOrt.datentraeger("primary:Family_Projekt_de"));
        assertEquals("1A2B-3C4D", SicherungsOrt.datentraeger("1A2B-3C4D:"));
        assertTrue(SicherungsOrt.gleicherDatentraeger("1A2B-3C4D:", "1A2B-3C4D:Family_Projekt_de"));
        assertFalse(SicherungsOrt.gleicherDatentraeger("5E6F-7A8B:", "1A2B-3C4D:Family_Projekt_de"));
        assertFalse(SicherungsOrt.gleicherDatentraeger("", ""));
        assertFalse(SicherungsOrt.gleicherDatentraeger(null, "primary:x"));
    }
    @Test public void freigabeInGebrauchNurBeiGleicherAdresse() {
        HashSet<String> g = new HashSet<>(Arrays.asList("content://a/tree/1A2B-3C4D%3A", "content://a/tree/primary%3AX"));
        assertTrue(Freigaben.inGebrauch(g, "content://a/tree/1A2B-3C4D%3A"));
        assertFalse(Freigaben.inGebrauch(g, "content://a/tree/5E6F-7A8B%3A"));
        assertFalse(Freigaben.inGebrauch(g, ""));
        assertFalse(Freigaben.inGebrauch(g, null));
    }
    @Test public void festerNameDesProTresorsIstGueltig() throws Exception {
        assertEquals("Family_Projekt_de", Hauptordner.name("Family_Projekt_de"));
    }

    /** Klaus' Gerätetest 1.0.23: die USB-SSD fehlt in Androids Liste, steht aber unter /storage – sie kommt dazu, sonst nichts. */
    @Test public void usbSpeicherAusStorageErgaenzt() throws Exception {
        org.json.JSONArray bekannt = new org.json.JSONArray()
            .put(new org.json.JSONObject().put("id", "primary")).put(new org.json.JSONObject().put("id", "1a2b-3c4d"));
        String[] storage = {"emulated", "self", "1A2B-3C4D", "0E59-8A6D", "kein-speicher", "0E59-8A6D", "ABCD-12345"};
        assertEquals(Arrays.asList("0E59-8A6D"), SicherungsOrt.weitereDatentraeger(storage, bekannt));
        assertTrue(SicherungsOrt.weitereDatentraeger(null, bekannt).isEmpty());
        assertEquals(Arrays.asList("0E59-8A6D", "1A2B-3C4D"), SicherungsOrt.weitereDatentraeger(storage, new org.json.JSONArray()));
    }
}
