package de.familyprojekt.tresor;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.Test;
import static org.junit.Assert.*;

/** Gemerkte Ordnerlisten im SAF-Weg: wenige Abfragen, und trotzdem nie die falsche Datei, wenn eine andere App mittendrin schreibt. */
public class DokumentAblageTest {
    /** Speicher wie bei SAF: Dokumente nur über Kennungen, die mit dem Ort nichts zu tun haben. Zählt jede Abfrage. */
    static final class Probe implements DokumentAblage.Speicher {
        static final class Dok { String kennung, eltern, name; boolean ordner; byte[] daten = new byte[0]; }
        final Map<String, Dok> doks = new LinkedHashMap<>();
        int nr, listen, einzeln, zeilen, bisTot = -1; boolean tot, keinWeg; Runnable vorDemOeffnen, vorDemAnlegen; boolean nummerieren = true, ordnerWegIstLeer;
        Dok fremd(String eltern, String name, boolean ordner, String text) {
            Dok d = new Dok(); d.kennung = "k" + (++nr); d.eltern = eltern; d.name = name; d.ordner = ordner; d.daten = text.getBytes(StandardCharsets.UTF_8); doks.put(d.kennung, d); return d;
        }
        Dok suche(String eltern, String name) { for (Dok d : doks.values()) if (d.eltern.equals(eltern) && d.name.equals(name)) return d; return null; }
        void weg(String kennung) { doks.remove(kennung); for (Dok d : new ArrayList<>(doks.values())) if (d.eltern.equals(kennung)) weg(d.kennung); }
        private DokumentAblage.Kind kind(Dok d) { return new DokumentAblage.Kind(d.kennung, d.name, d.ordner); }
        private Dok da(String k) throws IOException {
            if (vorDemOeffnen != null) { Runnable r = vorDemOeffnen; vorDemOeffnen = null; r.run(); }
            Dok d = doks.get(k); if (d == null || d.ordner) throw new DokumentAblage.Weg(); return d;
        }
        @Override public List<DokumentAblage.Kind> kinder(String ordner) throws IOException {
            listen++; List<DokumentAblage.Kind> aus = new ArrayList<>();
            if (!ordner.equals("w") && !doks.containsKey(ordner)) { if (ordnerWegIstLeer) return aus; throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
            for (Dok d : doks.values()) if (d.eltern.equals(ordner)) { aus.add(kind(d)); zeilen++; }
            return aus;
        }
        @Override public DokumentAblage.Kind eines(String k) { einzeln++; Dok d = doks.get(k); return d == null ? null : kind(d); }
        @Override public String anlegen(String ordner, boolean alsOrdner, String name) {
            schritt();
            if (vorDemAnlegen != null) { Runnable r = vorDemAnlegen; vorDemAnlegen = null; r.run(); }
            String n = name; if (nummerieren) for (int i = 1; suche(ordner, n) != null; i++) n = name + " (" + i + ")";
            String k = fremd(ordner, n, alsOrdner, "").kennung; schritt(); return k;
        }
        @Override public void loeschen(String k) throws IOException { schritt(); if (!doks.containsKey(k)) throw new IOException("weg"); weg(k); schritt(); }
        @Override public byte[] lesen(String k, int grenze) throws IOException { return da(k).daten; }
        @Override public OutputStream schreiben(String k) throws IOException {
            Dok d = da(k); schritt();
            return new OutputStream() { // jeder Block kommt sofort an; ein Abbruch lässt eine halbe Datei liegen
                @Override public void write(int b) throws IOException { write(new byte[] {(byte) b}, 0, 1); }
                @Override public void write(byte[] b, int o, int n) throws IOException {
                    if (tot) throw new HartBeendet();
                    int ganz = n, alt = d.daten.length; boolean ende = bisTot >= 0 && bisTot-- == 0; if (ende) n = n / 2;
                    d.daten = Arrays.copyOf(d.daten, alt + n); System.arraycopy(b, o, d.daten, alt, n);
                    if (ende) { tot = true; throw new HartBeendet(); }
                }
            };
        }
        @Override public Ablage.Kanal kanal(String k) throws IOException {
            byte[] b = da(k).daten; java.nio.file.Path p = java.nio.file.Files.createTempFile("dok", ".bin"); java.nio.file.Files.write(p, b);
            java.io.FileInputStream in = new java.io.FileInputStream(p.toFile()); return new Ablage.Kanal(in.getChannel(), () -> { in.close(); java.nio.file.Files.delete(p); });
        }
        @Override public long groesse(String k) throws IOException { return da(k).daten.length; }
        /** Der Prozess endet hart: ab hier kommt nichts mehr beim Speicher an, auch kein Aufräumen. */
        static final class HartBeendet extends Error { }
        private void schritt() { if (tot) throw new HartBeendet(); if (bisTot >= 0 && bisTot-- == 0) { tot = true; throw new HartBeendet(); } }
        @Override public String elternVon(String k) { einzeln++; Dok d = doks.get(k); return d == null || keinWeg ? null : d.eltern; }
        void null0() { listen = einzeln = zeilen = 0; }
    }

    private final Probe s = new Probe();
    private final DokumentAblage a = new DokumentAblage(s, "w");
    private static String text(byte[] b) { return new String(b, StandardCharsets.UTF_8); }
    private void schreiben(String pfad, String t) throws IOException { try (OutputStream o = a.neu(pfad)) { o.write(t.getBytes(StandardCharsets.UTF_8)); } }
    private void erwartet(String code, org.junit.function.ThrowingRunnable r) { assertEquals(code, assertThrows(IOException.class, r).getMessage()); }

    @Test public void einVorgangListetDenOrdnerNurEinmal() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung;
        for (int i = 0; i < 50; i++) s.fremd(f, "d" + i, false, "t" + i);
        try (Ablage.Vorgang v = a.vorgang()) {
            for (int i = 0; i < 50; i++) { assertEquals("t" + i, text(a.lesen("Fach/d" + i, 100))); assertEquals(i < 10 ? 2 : 3, a.groesse("Fach/d" + i)); }
            assertEquals("Wurzel und Fach je einmal", 2, s.listen);
        }
        s.null0(); a.lesen("Fach/d1", 100);
        assertEquals("nach dem Vorgang ist die Dateiliste vergessen, der Ordner bleibt gemerkt", 1, s.listen);
    }

    @Test public void anlegenFragtNurDasEineDokument() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung;
        for (int i = 0; i < 50; i++) s.fremd(f, "d" + i, false, "");
        a.gibtEs("Fach"); s.null0();
        schreiben("Fach/neu", "x");
        assertEquals("nur der eine Fehltreffer listet auf", 1, s.listen);
        s.null0();
        try (Ablage.Vorgang v = a.vorgang()) { schreiben("Fach/neu2", "y"); assertEquals("y", text(a.lesen("Fach/neu2", 9))); a.loeschen("Fach/neu2"); }
        assertEquals("Lesen und Löschen des eigenen Neuen ohne weitere Liste", 1, s.listen);
        assertNull(s.suche(f, "neu2"));
    }

    @Test public void fremdeAppLegtMittendrinAn() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung; s.fremd(f, "alt", false, "");
        try (Ablage.Vorgang v = a.vorgang()) {
            assertFalse(a.gibtEs("Fach/fremd"));
            s.fremd(f, "fremd", false, "von der anderen App");
            assertTrue("Fehltreffer wird frisch nachgesehen", a.gibtEs("Fach/fremd"));
            assertEquals("von der anderen App", text(a.lesen("Fach/fremd", 100)));
            s.fremd(f, "fremd2", false, "bleibt");
            erwartet("TRESOR_DATEI_DA", () -> a.neu("Fach/fremd2"));
            assertEquals("bleibt", text(s.suche(f, "fremd2").daten));
            assertEquals(Arrays.asList("alt", "fremd", "fremd2"), a.liste("Fach"));
        }
    }

    @Test public void fremdeAppLoeschtErsetztOderBenenntUm() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung;
        for (String n : new String[] {"weg", "ersetzt", "umbenannt"}) s.fremd(f, n, false, "alt");
        try (Ablage.Vorgang v = a.vorgang()) {
            a.liste("Fach");
            s.weg(s.suche(f, "weg").kennung);
            erwartet("TRESOR_DATEI_FEHLT", () -> a.lesen("Fach/weg", 100));
            assertFalse(a.gibtEs("Fach/weg"));
            s.weg(s.suche(f, "ersetzt").kennung); s.fremd(f, "ersetzt", false, "neu");
            assertEquals("neu", text(a.lesen("Fach/ersetzt", 100)));
            s.suche(f, "umbenannt").name = "andere Datei"; // dieselbe Kennung zeigt jetzt auf eine andere Datei
            erwartet("TRESOR_DATEI_FEHLT", () -> a.lesen("Fach/umbenannt", 100));
            erwartet("TRESOR_DATEI_FEHLT", () -> a.kanal("Fach/umbenannt"));
            a.loeschen("Fach/umbenannt");
            assertNotNull("die umbenannte Datei wird nicht gelöscht", s.suche(f, "andere Datei"));
        }
    }

    @Test public void zwischenNachsehenUndOeffnenErsetzt() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung; s.fremd(f, "d", false, "alt");
        s.vorDemOeffnen = () -> { s.weg(s.suche(f, "d").kennung); s.fremd(f, "d", false, "neu"); };
        assertEquals("neu", text(a.lesen("Fach/d", 100)));
        s.vorDemOeffnen = () -> s.weg(s.suche(f, "d").kennung);
        erwartet("TRESOR_DATEI_FEHLT", () -> a.groesse("Fach/d"));
    }

    @Test public void gleichzeitigAngelegterNameWirdNichtBehalten() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung;
        s.vorDemAnlegen = () -> s.fremd(f, "d", false, "fremd");
        erwartet("TRESOR_DATEI_DA", () -> a.neu("Fach/d"));
        assertEquals("fremd", text(s.suche(f, "d").daten));
        assertNull("„ (1)“ bleibt nicht liegen", s.suche(f, "d (1)"));
    }

    @Test public void nieUeberschreibenAuchOhneNummerierung() throws Exception {
        s.nummerieren = false; String f = s.fremd("w", "Fach", true, "").kennung; s.fremd(f, "d", false, "alt");
        erwartet("TRESOR_DATEI_DA", () -> a.neu("Fach/d"));
        try (Ablage.Vorgang v = a.vorgang()) { a.liste("Fach"); erwartet("TRESOR_DATEI_DA", () -> a.neu("Fach/d")); }
        assertEquals(2, s.doks.size());
    }

    @Test public void ersetzterOrdnerWirdNeuGesucht() throws Exception {
        for (boolean leer : new boolean[] {false, true}) {
            s.doks.clear(); s.ordnerWegIstLeer = leer;
            String f = s.fremd("w", "Fach", true, "").kennung; s.fremd(f, "d", false, "alt");
            assertEquals("alt", text(a.lesen("Fach/d", 9)));
            s.weg(f); String g = s.fremd("w", "Fach", true, "").kennung; s.fremd(g, "d", false, "neu");
            assertEquals("zwischen zwei Vorgängen", "neu", text(a.lesen("Fach/d", 9)));
            try (Ablage.Vorgang v = a.vorgang()) {
                assertTrue(a.istOrdner("Fach"));
                s.weg(g); String h = s.fremd("w", "Fach", true, "").kennung; s.fremd(h, "d", false, "mittendrin");
                assertEquals("mittendrin", text(a.lesen("Fach/d", 99)));
                s.weg(h); assertEquals("mitten im Vorgang gelöscht", 0, a.liste("Fach").size());
            }
            assertFalse(a.istOrdner("Fach"));
        }
    }

    @Test public void verschobenerOrdnerGiltNichtMehr() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung, g = s.fremd("w", "Anderswo", true, "").kennung;
        String u = s.fremd(f, "Unter", true, "").kennung; s.fremd(u, "d", false, "alt");
        assertEquals("alt", text(a.lesen("Fach/Unter/d", 9)));
        // Dieselbe Kennung, derselbe Name, anderer Ort – erst ohne, dann mit neuem Ordner an der alten Stelle.
        s.doks.get(u).eltern = g;
        erwartet("TRESOR_DATEI_FEHLT", () -> a.lesen("Fach/Unter/d", 9)); assertFalse(a.istOrdner("Fach/Unter"));
        schreiben("Fach/Unter/neu", "x");
        assertNull("nichts im verschobenen Ordner angelegt", s.suche(u, "neu")); assertNotNull(s.suche(s.suche(f, "Unter").kennung, "neu"));
        a.loeschen("Fach/Unter/d"); assertNotNull("im verschobenen Ordner nichts gelöscht", s.suche(u, "d"));
        // Der Elternordner ist umbenannt oder verschoben, der Unterordner selbst unverändert.
        String n = s.suche(f, "Unter").kennung; s.doks.get(f).name = "Fach alt"; String f2 = s.fremd("w", "Fach", true, "").kennung;
        assertFalse(a.gibtEs("Fach/Unter/neu")); schreiben("Fach/Unter/zwei", "y");
        assertNull(s.suche(n, "zwei")); assertEquals(f2, s.doks.get(s.suche(f2, "Unter").kennung).eltern);
    }

    @Test public void verschobeneDateiGiltNichtMehr() throws Exception {
        String f = s.fremd("w", "Fach", true, "").kennung, g = s.fremd("w", "Anderswo", true, "").kennung; Probe.Dok d = s.fremd(f, "d", false, "alt");
        try (Ablage.Vorgang v = a.vorgang()) {
            a.liste("Fach"); d.eltern = g;
            erwartet("TRESOR_DATEI_FEHLT", () -> a.lesen("Fach/d", 9)); a.loeschen("Fach/d"); assertTrue(s.doks.containsValue(d));
            s.fremd(f, "d", false, "neu"); assertEquals("neu", text(a.lesen("Fach/d", 9)));
        }
    }

    @Test public void speicherOhneOrtsangabeBleibtRichtig() throws Exception {
        s.keinWeg = true; String f = s.fremd("w", "Fach", true, "").kennung, g = s.fremd("w", "Anderswo", true, "").kennung;
        schreiben("Fach/Unter/d", "x"); assertEquals("x", text(a.lesen("Fach/Unter/d", 9)));
        s.suche(f, "Unter").eltern = g; assertFalse(a.gibtEs("Fach/Unter/d")); schreiben("Fach/Unter/d", "y"); assertEquals("y", text(a.lesen("Fach/Unter/d", 9)));
    }

    /**
     * An jeder Stelle hart beendet, an der etwas geschrieben wird: danach neu öffnen, alles Alte lesbar, derselbe Schritt gelingt noch einmal.
     * Bekannte Grenze (gab es schon vor den gemerkten Ordnerlisten, siehe docs/TRESORORDNER.md): Endet die App, während sie den neuen Stand des
     * Inhaltsverzeichnisses schreibt, meldet das Fach „beschädigt“, bis dieser halbe Stand weg ist. Geprüft wird: nur dort, gemeldet statt
     * falsch gelesen, und ohne die halbe Datei ist alles wieder da.
     */
    private int hartBeendet(boolean quittieren) throws Exception {
        int stelle = 0, halberStand = 0;
        String kw = "Erfundenes Kennwort 1"; byte[] eins = "Eins".getBytes(StandardCharsets.UTF_8), zwei = new byte[70000];
        Probe vorlage = new Probe(); Eintrag e;
        byte[] haupt;
        try (TresorOrdner fa = TresorOrdner.anlegen(new DokumentAblage(vorlage, "w"), "familienakte", kw)) {
            e = new Uebergaben(fa).senden("workflow-pdf-pro", "eins", "akte-1", "", "Eins.txt", "text/plain", new ByteArrayInputStream(eins)); haupt = fa.hauptschluesselKopie();
        }
        for (; ; stelle++) {
            Probe p = new Probe(); p.nr = vorlage.nr;
            for (Probe.Dok d : vorlage.doks.values()) { Probe.Dok k = new Probe.Dok(); k.kennung = d.kennung; k.eltern = d.eltern; k.name = d.name; k.ordner = d.ordner; k.daten = d.daten.clone(); p.doks.put(k.kennung, k); }
            String app = quittieren ? "workflow-pdf-pro" : "familienakte";
            boolean durch = false;
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), app, haupt)) {
                p.bisTot = stelle;
                if (quittieren) new Uebergaben(t).quittieren(e.id, e.sha256);
                else new Uebergaben(t).senden("workflow-pdf-pro", "zwei", "akte-2", "", "Zwei.bin", "text/plain", new ByteArrayInputStream(zwei));
                durch = true;
            } catch (Probe.HartBeendet tot) { /* wie SIGKILL */ }
            p.bisTot = -1; p.tot = false;
            if (durch) break;
            String wo = quittieren + " Stelle " + stelle;
            try { nachDemEnde(p, haupt, e, zwei, quittieren, wo); }
            catch (IOException x) {
                assertEquals(wo, "TRESOR_BESCHAEDIGT", x.getMessage());
                String halb = null; for (Probe.Dok d : p.doks.values()) if (!vorlage.doks.containsKey(d.kennung) && d.name.startsWith("v-")) halb = d.kennung;
                assertNotNull(wo + ": nur der halbe Verzeichnis-Stand darf stören", halb);
                p.weg(halb); halberStand++;
                nachDemEnde(p, haupt, e, zwei, quittieren, wo);
            }
        }
        if (quittieren) assertEquals(0, halberStand);
        return stelle;
    }
    private void nachDemEnde(Probe p, byte[] haupt, Eintrag e, byte[] zwei, boolean quittieren, String wo) throws IOException {
        try (TresorOrdner fa = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), "familienakte", haupt); TresorOrdner wpp = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), "workflow-pdf-pro", haupt)) {
            Uebergaben uf = new Uebergaben(fa), uw = new Uebergaben(wpp);
            assertEquals(wo, "Eins", text(uw.lesen(e.id)));
            if (!quittieren) {
                Eintrag z = uf.senden("workflow-pdf-pro", "zwei", "akte-2", "", "Zwei.bin", "text/plain", new ByteArrayInputStream(zwei));
                assertArrayEquals(wo, zwei, uw.lesen(z.id)); assertEquals(wo + ": genau zwei Briefe", 2, uw.offen().size());
            }
            uw.quittieren(e.id, e.sha256); assertTrue(wo, uf.bestaetigt("workflow-pdf-pro", e.id));
        }
    }
    @Test public void hartBeendetMittenImSenden() throws Exception { assertTrue(hartBeendet(false) > 8); }
    @Test public void hartBeendetMittenImAbhaken() throws Exception { assertTrue(hartBeendet(true) > 3); }

    @Test public void ordnerUndDateiWerdenUnterschieden() throws Exception {
        s.fremd("w", "x", false, "");
        assertFalse(a.istOrdner("x"));
        erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> a.ordner("x/y"));
        a.ordner("a/b"); a.ordner("a/b"); assertEquals(3, s.doks.size()); assertTrue(a.istOrdner("a/b"));
        a.loeschen("a"); assertFalse(a.gibtEs("a/b")); a.ordner("a/b"); assertTrue(a.istOrdner("a/b"));
        erwartet("TRESOR_PFAD", () -> a.neu("a/../b"));
    }

    @Test public void uebergabeMitVielenMarkenBleibtBeiWenigenListen() throws Exception {
        try (TresorOrdner fa = TresorOrdner.anlegen(a, "familienakte", "Erfundenes Kennwort 1")) {
            Eintrag e = new Uebergaben(fa).senden("workflow-pdf-pro", "brief-1", "akte-1", "", "Brief.txt", "text/plain", new ByteArrayInputStream("Hallo".getBytes(StandardCharsets.UTF_8)));
            DokumentAblage b = new DokumentAblage(s, "w");
            try (TresorOrdner wpp = TresorOrdner.oeffnen(b, "workflow-pdf-pro", "Erfundenes Kennwort 1")) {
                b.ordner("Tresorordner/marken/workflow-pdf-pro");
                String m = b.kennung("Tresorordner/marken/workflow-pdf-pro"), u = b.kennung("Eingang-WorkflowPDF/Uebergaben");
                for (int i = 0; i < 1200; i++) { s.fremd(m, "eingang-workflowpdf--alt" + i + ".json", false, "{}"); s.fremd(u, "alt" + i, true, ""); }
                Eintrag zwei = new Uebergaben(fa).senden("workflow-pdf-pro", "brief-2", "akte-2", "", "Zwei.txt", "text/plain", new ByteArrayInputStream("Zwei".getBytes(StandardCharsets.UTF_8)));
                Uebergaben wu = new Uebergaben(wpp);
                s.null0(); assertEquals("Hallo", text(wu.lesen(e.id)));
                assertTrue("Lesen: der große Ordner höchstens einmal, " + s.zeilen + " Zeilen", s.zeilen < 1300);
                s.null0(); assertEquals("Zwei", text(wu.lesen(zwei.id)));
                assertTrue("der nächste Brief braucht die große Liste nicht mehr, " + s.zeilen + " Zeilen", s.zeilen < 100);
                s.null0(); wu.quittieren(e.id, e.sha256);
                assertTrue("Quittung: nur die Marken, und die einmal, " + s.zeilen + " Zeilen", s.zeilen < 1300);
                int vorher = s.doks.size(); wu.quittieren(e.id, e.sha256); assertEquals("zweite Quittung legt nichts an", vorher, s.doks.size());
                assertTrue(new Uebergaben(fa).bestaetigt("workflow-pdf-pro", e.id));
            }
        }
    }
}
