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
        int nachFehler, nr, listen, einzeln, zeilen, bisTot = -1; boolean tot, keinWeg, kannUmbenennen = true, umbenennenMeldetFehler, danachListeKaputt, neuScheitert, abgezogen, abgezogenNachFehler; Runnable vorDemOeffnen, vorDemAnlegen, vorDemStand; boolean nummerieren = true, ordnerWegIstLeer;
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
            if (abgezogenBeiListe != null && doks.containsKey(ordner) && doks.get(ordner).name.equals(abgezogenBeiListe)) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
            if (abgezogen || listeKaputt) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
            listen++; List<DokumentAblage.Kind> aus = new ArrayList<>();
            if (!ordner.equals("w") && !doks.containsKey(ordner)) { if (ordnerWegIstLeer) return aus; throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
            for (Dok d : doks.values()) if (d.eltern.equals(ordner)) { aus.add(kind(d)); zeilen++; }
            return aus;
        }
        @Override public DokumentAblage.Kind eines(String k) { einzeln++; Dok d = doks.get(k); return d == null || abgezogen ? null : kind(d); }
        @Override public String anlegen(String ordner, boolean alsOrdner, String name) throws IOException {
            if (neuScheitert && (name.startsWith("neu-") || name.startsWith("v-"))) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
            if (vorDemZwischen != null && name.endsWith("-" + FACHDATEI)) { Runnable w = vorDemZwischen; vorDemZwischen = null; w.run(); }
            if (vorDemDok != null && name.matches("[0-9a-f-]{36}\\.fpt")) { Runnable w = vorDemDok; vorDemDok = null; w.run(); }
            if (vorDemFach != null && name.equals(FACHDATEI)) { Runnable w = vorDemFach; vorDemFach = null; w.run(); }
            if (vorDemStand != null && name.startsWith("neu-")) { Runnable w = vorDemStand; vorDemStand = null; w.run(); }
            schritt();
            if (vorDemAnlegen != null) { Runnable r = vorDemAnlegen; vorDemAnlegen = null; r.run(); }
            String n = name; if (nummerieren) for (int i = 1; suche(ordner, n) != null; i++) n = name + " (" + i + ")";
            String k = fremd(ordner, n, alsOrdner, "").kennung; schritt(); return k;
        }
        @Override public void loeschen(String k) throws IOException { if (vorDemLoeschen != null && doks.containsKey(k) && doks.get(k).name.matches("[0-9a-f-]{36}\\.fpt")) { Runnable w = vorDemLoeschen; vorDemLoeschen = null; w.run(); } schritt(); if (!doks.containsKey(k)) throw new IOException("weg"); if (platz >= 0) platz += doks.get(k).daten.length; weg(k); schritt(); }
        long platz = -1; String kaputt; Runnable vorDemLoeschen; int lesefehlerNr; boolean lesefehlerBleibt, listeKaputt; String lesefehlerBei, vollBei, abgezogenBeiListe, imUmbenennenVon = FACHDATEI; Runnable vorDemZwischen, imUmbenennen, vorDemFach, vorDemDok;
        @Override public String umbenennen(String k, String name) {
            if (!kannUmbenennen) return null;
            schritt(); Dok d = doks.get(k); if (d == null) return null;
            if (imUmbenennen != null && name.equals(imUmbenennenVon)) { Runnable w = imUmbenennen; imUmbenennen = null; w.run(); }
            d.name = suche(d.eltern, name) == null ? name : name + " (1)"; schritt();
            if (danachListeKaputt && name.startsWith("v-")) listeKaputt = true;
            return umbenennenMeldetFehler ? null : k;
        }
        @Override public byte[] lesen(String k, int grenze) throws IOException {
            Dok d = da(k); if (lesefehlerBei != null && d.name.endsWith(lesefehlerBei) && (--lesefehlerNr == 0 || lesefehlerBleibt && lesefehlerNr < 0)) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR"); return d.daten;
        }
        @Override public OutputStream schreiben(String k) throws IOException {
            Dok d = da(k); schritt();
            return new OutputStream() { // jeder Block kommt sofort an; ein Abbruch lässt eine halbe Datei liegen
                @Override public void write(int b) throws IOException { write(new byte[] {(byte) b}, 0, 1); }
                @Override public void write(byte[] b, int o, int n) throws IOException {
                    if (tot) throw new HartBeendet();
                    if (platz >= 0 && n > platz) { d.daten = Arrays.copyOf(d.daten, d.daten.length + (int) platz); platz = 0; throw new IOException("write failed: ENOSPC (No space left on device)"); }
                    if (platz >= 0) platz -= n;
                    if (vollBei != null && d.name.startsWith(vollBei)) { d.daten = Arrays.copyOf(b, n / 2); throw new IOException("VOLL"); }
                    int ganz = n, alt = d.daten.length; boolean ende = bisTot >= 0 && bisTot-- == 0; if (ende) n = n / 2;
                    d.daten = Arrays.copyOf(d.daten, alt + n); System.arraycopy(b, o, d.daten, alt, n);
                    if (ende) { tot = true; throw new HartBeendet(); }
                }
            };
        }
        @Override public Ablage.Kanal kanal(String k) throws IOException {
            if (abgezogen) throw new DokumentAblage.Weg();
            if (k.equals(kaputt)) throw new IOException("read failed: EIO (I/O error)");
            byte[] b = da(k).daten; if (abgezogenNachFehler && b.length == 100) abgezogen = ++nachFehler == 2; java.nio.file.Path p = java.nio.file.Files.createTempFile("dok", ".bin"); java.nio.file.Files.write(p, b);
            java.io.FileInputStream in = new java.io.FileInputStream(p.toFile()); return new Ablage.Kanal(in.getChannel(), () -> { in.close(); java.nio.file.Files.delete(p); });
        }
        @Override public long groesse(String k) throws IOException { return da(k).daten.length; }
        /** Der Prozess endet hart: ab hier kommt nichts mehr beim Speicher an, auch kein Aufräumen. */
        static final class HartBeendet extends Error { }
        private void schritt() { if (tot) throw new HartBeendet(); if (bisTot >= 0 && bisTot-- == 0) { tot = true; throw new HartBeendet(); } }
        @Override public String elternVon(String k) { einzeln++; Dok d = doks.get(k); return d == null || keinWeg ? null : d.eltern; }
        Probe kopie() {
            Probe p = new Probe(); p.nr = nr;
            for (Dok d : doks.values()) { Dok k = new Dok(); k.kennung = d.kennung; k.eltern = d.eltern; k.name = d.name; k.ordner = d.ordner; k.daten = d.daten.clone(); p.doks.put(k.kennung, k); }
            return p;
        }
        Map<String, byte[]> dateien() { Map<String, byte[]> m = new LinkedHashMap<>(); for (Dok d : doks.values()) if (!d.ordner) m.put(d.name, d.daten.clone()); return m; }
        void null0() { listen = einzeln = zeilen = 0; }
    }

    @org.junit.Before public void kurzWarten() { TresorOrdner.wartenMs = 2; }
    @org.junit.After public void wieImBetrieb() { TresorOrdner.wartenMs = 400; }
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

    /** An jeder Stelle hart beendet, an der etwas geschrieben wird: danach neu öffnen, alles Alte lesbar, derselbe Schritt gelingt noch einmal. */
    private int hartBeendet(boolean quittieren, boolean umbenennen) throws Exception {
        int stelle = 0, geheilt = 0;
        byte[] zwei = new byte[70000]; Probe vorlage = new Probe(); Eintrag e; byte[] haupt;
        try (TresorOrdner fa = TresorOrdner.anlegen(new DokumentAblage(vorlage, "w"), "familienakte", "Erfundenes Kennwort 1")) {
            e = new Uebergaben(fa).senden("workflow-pdf-pro", "eins", "akte-1", "", "Eins.txt", "text/plain", new ByteArrayInputStream("Eins".getBytes(StandardCharsets.UTF_8))); haupt = fa.hauptschluesselKopie();
        }
        for (; ; stelle++) {
            Probe p = vorlage.kopie(); p.kannUmbenennen = umbenennen;
            boolean durch = false;
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), quittieren ? "workflow-pdf-pro" : "familienakte", haupt)) {
                p.bisTot = stelle;
                if (quittieren) new Uebergaben(t).quittieren(e.id, e.sha256);
                else new Uebergaben(t).senden("workflow-pdf-pro", "zwei", "akte-2", "", "Zwei.bin", "text/plain", new ByteArrayInputStream(zwei));
                durch = true;
            } catch (Probe.HartBeendet tot) { /* wie SIGKILL */ }
            p.bisTot = -1; p.tot = false;
            if (durch) break;
            String wo = (quittieren ? "Abhaken" : "Senden") + (umbenennen ? "" : " ohne Umbenennen") + ", Stelle " + stelle;
            Map<String, byte[]> vorher = p.dateien();
            try (TresorOrdner fa = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), "familienakte", haupt); TresorOrdner wpp = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), "workflow-pdf-pro", haupt)) {
                if (!umbenennen) { fa.heilenErlauben(); wpp.heilenErlauben(); } // sonst muss es ganz ohne Heilen gehen, so liest auch jede ältere App
                Uebergaben uf = new Uebergaben(fa), uw = new Uebergaben(wpp);
                assertEquals(wo, "Eins", text(uw.lesen(e.id)));
                boolean gemeldet = !wpp.hinweise().isEmpty(); if (gemeldet) geheilt++;
                if (!quittieren) {
                    Eintrag z = uf.senden("workflow-pdf-pro", "zwei", "akte-2", "", "Zwei.bin", "text/plain", new ByteArrayInputStream(zwei));
                    assertEquals(wo + ": auch der Sender meldet es", gemeldet, !fa.hinweise().isEmpty());
                    try (TresorOrdner ohneHeilen = TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), "workflow-pdf-pro", haupt)) {
                        assertArrayEquals(wo, zwei, new Uebergaben(ohneHeilen).lesen(z.id)); assertEquals(wo + ": genau zwei Briefe", 2, new Uebergaben(ohneHeilen).offen().size());
                    }
                    if (gemeldet) { // die halbe Datei ist noch da, nur unter anderem Namen
                        byte[] halb = null, jetzt = null; for (Map.Entry<String, byte[]> x : vorher.entrySet()) if (x.getKey().startsWith("v-") && !vorlage.dateien().containsKey(x.getKey())) halb = x.getValue();
                        for (Map.Entry<String, byte[]> x : p.dateien().entrySet()) if (x.getKey().startsWith("beiseite-abgeschnitten-v-")) jetzt = x.getValue();
                        assertArrayEquals(wo, halb, jetzt);
                    }
                }
                uw.quittieren(e.id, e.sha256); assertTrue(wo, uf.bestaetigt("workflow-pdf-pro", e.id));
            }
        }
        assertEquals("geheilt werden muss nur, wo der Speicher nicht umbenennen kann", !umbenennen && !quittieren, geheilt > 0);
        return stelle;
    }
    @Test public void hartBeendetMittenImSenden() throws Exception { assertTrue(hartBeendet(false, true) > 8); }
    @Test public void hartBeendetMittenImSendenOhneUmbenennen() throws Exception { assertTrue(hartBeendet(false, false) > 8); }
    @Test public void hartBeendetMittenImAbhaken() throws Exception { assertTrue(hartBeendet(true, true) > 3); }

    @Test public void hartBeendetBeimHeilen() throws Exception {
        for (boolean umbenennen : new boolean[] {true, false}) {
            Lage l = new Lage(); l.p.kannUmbenennen = umbenennen; l.neuesterStand().daten = Arrays.copyOf(l.neuesterStand().daten, 200);
            for (int stelle = 0; ; stelle++) {
                Probe p = l.p.kopie(); p.kannUmbenennen = umbenennen; boolean durch = false;
                try (TresorOrdner fa = l.offen(p, "familienakte")) { fa.heilenErlauben(); p.bisTot = stelle; new Uebergaben(fa).senden("workflow-pdf-pro", "drei", "akte-3", "", "Drei.txt", "text/plain", new ByteArrayInputStream(new byte[9])); durch = true; }
                catch (Probe.HartBeendet tot) { }
                p.bisTot = -1; p.tot = false; if (durch) { nieStill(l, p, "ganz", true); break; }
                String wo = "Stelle " + stelle + (umbenennen ? "" : " ohne Umbenennen");
                nieStill(l, p, wo, durch);
                try (TresorOrdner fa = l.offen(p, "familienakte"); TresorOrdner wpp = l.offen(p, "workflow-pdf-pro")) {
                    fa.heilenErlauben(); Eintrag d = new Uebergaben(fa).senden("workflow-pdf-pro", "drei", "akte-3", "", "Drei.txt", "text/plain", new ByteArrayInputStream(new byte[9]));
                    assertEquals(wo, 9, new Uebergaben(wpp).lesen(d.id).length); for (int i = 0; i < 4; i++) Lage.senden(fa, "mehr-" + i);
                    nieStill(l, p, wo + " danach", true);
                }
            }
        }
    }

    /** Brief „zwei“ stand nur im unlesbaren Stand: Entweder meldet das Fach den Fehler, oder der neue Stand (mit „drei“) gilt. Der Sender weiß es immer. */
    private void nieStill(Lage l, Probe p, String wo, boolean neuerStandMuss) throws IOException {
        try (TresorOrdner alt = l.offen(p, "workflow-pdf-pro"); TresorOrdner fa = l.offen(p, "familienakte")) {
            boolean drei = false; String code = "";
            try { for (Map<String, Object> m : new Uebergaben(alt).offen()) drei |= ((Map<?, ?>) m.get("vertrag")).get("id").equals("drei"); } catch (IOException e) { code = e.getMessage(); }
            if (neuerStandMuss) assertTrue(wo, drei); else assertTrue(wo + ": still auf den alten Stand zurückgefallen", drei || code.equals("TRESOR_BESCHAEDIGT"));
            fa.heilenErlauben(); fa.eigenesVerzeichnis("eingang-workflowpdf"); java.util.Set<Object> h = new java.util.HashSet<>();
            for (Map<String, Object> m : fa.alleHinweise()) h.add(m.get("schluessel"));
            assertTrue(wo + ": der Sender muss es sagen können, bekannt ist " + h, h.contains("eingang-workflowpdf|familienakte|" + l.neuesterStand().name));
            assertTrue(wo, fa.hatBeiseite("eingang-workflowpdf"));
            boolean da = false; for (Probe.Dok d : p.doks.values()) da |= Arrays.equals(d.daten, l.neuesterStand().daten); assertTrue(wo + ": die unlesbare Datei ist weg", da);
        }
    }
    @Test public void scheitertDasSchreibenBleibtDerFehlerSichtbar() throws Exception {
        for (boolean umbenennen : new boolean[] {true, false}) {
            Lage l = new Lage(); l.p.kannUmbenennen = umbenennen; l.neuesterStand().daten = Arrays.copyOf(l.neuesterStand().daten, 200); l.p.neuScheitert = true;
            try (TresorOrdner fa = l.offen("familienakte")) { fa.heilenErlauben(); erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> Lage.senden(fa, "drei")); }
            l.p.neuScheitert = false; nieStill(l, l.p, "nach dem Fehler", false);
        }
    }

    @Test public void vollerSpeicherLaesstKeineHalbenKopienLiegen() throws Exception {
        Lage l = new Lage(); l.p.kannUmbenennen = false; l.neuesterStand().daten = Arrays.copyOf(l.neuesterStand().daten, 200); byte[] original = l.neuesterStand().daten.clone();
        l.p.vollBei = "beiseite-";
        try (TresorOrdner fa = l.offen("familienakte")) {
            fa.heilenErlauben(); for (int i = 0; i < 3; i++) erwartet("VOLL", () -> Lage.senden(fa, "drei"));
            for (String n : l.p.dateien().keySet()) assertFalse("liegen geblieben: " + n, n.startsWith("beiseite-") || n.startsWith("neu-"));
            assertArrayEquals("das Original bleibt", original, l.neuesterStand().daten); nieStill(l, l.p, "voll", false);
            l.p.vollBei = null; Lage.senden(fa, "drei"); int kopien = 0;
            for (Map.Entry<String, byte[]> x : l.p.dateien().entrySet()) if (x.getKey().startsWith("beiseite-")) { kopien++; assertArrayEquals(original, x.getValue()); }
            assertEquals("wieder Platz: genau eine, ganze Kopie", 1, kopien);
        }
    }
    @Test public void hinweisEinerAnderenAppErledigtSichWennSieNeuSchreibt() throws Exception {
        Lage l = new Lage(); l.neuesterStand().daten = Arrays.copyOf(l.neuesterStand().daten, 200);
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            wpp.heilenErlauben(); new Uebergaben(wpp).offen(); assertEquals(1, wpp.hinweise().size());
            fa.heilenErlauben(); Lage.senden(fa, "drei"); new Uebergaben(wpp).offen(); assertTrue(wpp.hinweise().isEmpty()); assertEquals("die eigene behält ihn", 1, fa.hinweise().size());
        }
    }

    @Test public void wiederUnlesbarWirdWiederGemeldet() throws Exception {
        // Wackliger USB-Speicher: unlesbar, lesbar, wieder unlesbar – derselbe Stand. Jeder Rückfall trägt den Hinweis.
        Lage l = new Lage(); Probe.Dok neu = l.neuesterStand(); byte[] gut = neu.daten, halb = Arrays.copyOf(gut, 200);
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) {
            wpp.heilenErlauben();
            for (int i = 0; i < 2; i++) {
                neu.daten = halb; assertEquals(1, new Uebergaben(wpp).offen().size()); assertEquals("Runde " + i, 1, wpp.hinweise().size());
                neu.daten = gut; assertEquals(2, new Uebergaben(wpp).offen().size()); assertTrue(wpp.hinweise().isEmpty());
            }
        }
    }

    private static final String FACH = "eingang-familienakte", FACHDATEI = "fach-" + FACH + ".json";
    /** Neues Fach anlegen und gleich senden, an jeder schreibenden Stelle hart beendet: danach geht es ohne Heilen weiter, auch für ältere Apps. */
    @Test public void neuesFachHartBeendet() throws Exception {
        Lage l = new Lage();
        for (int stelle = 0; ; stelle++) {
            Probe p = l.p.kopie(); boolean durch = false;
            try (TresorOrdner wpp = l.offen(p, "workflow-pdf-pro")) { p.bisTot = stelle; anFa(wpp, "neu"); durch = true; } catch (Probe.HartBeendet tot) { }
            p.bisTot = -1; p.tot = false; if (durch) { assertTrue(stelle > 12); break; }
            Probe.Dok d = p.suche(p.suche("w", "Tresorordner").kennung, FACHDATEI); if (d != null) assertTrue("Stelle " + stelle + ": halbe Schlüsseldatei", text(d.daten).endsWith("\"}"));
            try (TresorOrdner wpp = l.offen(p, "workflow-pdf-pro"); TresorOrdner fa = l.offen(p, "familienakte")) { Eintrag e = anFa(wpp, "neu"); assertEquals("Stelle " + stelle, "Hallo", text(new Uebergaben(fa).lesen(e.id))); }
        }
    }
    private static Eintrag anFa(TresorOrdner t, String id) throws IOException { return new Uebergaben(t).senden("familienakte", id, "dok-" + id, "", id + ".txt", "text/plain", new ByteArrayInputStream("Hallo".getBytes(StandardCharsets.UTF_8))); }

    @Test public void halbeSchluesseldateiBleibtEinFehlerUndUnangetastet() throws Exception {
        Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung; Probe.Dok d = l.p.fremd(v, FACHDATEI, false, "{\"format\":\"familyproj");
        try (TresorOrdner t = l.offen("workflow-pdf-pro")) { t.heilenErlauben(); erwartet("TRESOR_BESCHAEDIGT", () -> anFa(t, "x")); assertTrue(t.hinweise().isEmpty()); }
        assertSame(d, l.p.suche(v, FACHDATEI)); assertEquals("{\"format\":\"familyproj", text(d.daten));
    }

    @Test public void fehlenderSchluesselNurBeiLeeremFachNeu() throws Exception {
        for (int fall = 0; fall < 7; fall++) {
            Lage l = new Lage(); Probe p = l.p; String v = p.suche("w", "Tresorordner").kennung, wo = "Fall " + fall, uebergaben = p.fremd(p.fremd("w", "Eingang-Familienakte", true, "").kennung, "Uebergaben", true, "").kennung;
            p.fremd(uebergaben, "gescheitert", true, ""); // leere Unterordner zählen nicht
            if (fall == 1) p.fremd(uebergaben, "0b0f6d3e-1111-4222-8333-444455556666.fpt", false, "x");
            if (fall > 1 && fall < 5) p.fremd(p.fremd(p.fremd(p.suche(v, "verzeichnis").kennung, FACH, true, "").kennung, "bookledgerpro", true, "").kennung, new String[] {"v-00000000000000000001-x.fpt", "neu-x.fpt", "beiseite-x"}[fall - 2], false, "");
            if (fall == 5) p.fremd(p.fremd(p.fremd(v, "marken", true, "").kennung, "familienakte", true, "").kennung, FACH + "--x.json", false, "");
            if (fall == 6) p.abgezogenBeiListe = "Uebergaben";
            try (TresorOrdner t = l.offen("workflow-pdf-pro")) {
                if (fall == 0) { anFa(t, "x"); continue; }
                erwartet(fall == 6 ? "TRESOR_ORDNER_NICHT_ERREICHBAR" : "TRESOR_FACH_SCHLUESSEL_FEHLT", () -> anFa(t, "x"));
            }
            assertNull(wo, p.suche(v, FACHDATEI));
        }
        assertEquals("TRESOR_ORDNER_NICHT_ERREICHBAR", assertThrows(IOException.class, () -> new DateiAblage(new java.io.File(System.getProperty("java.io.tmpdir")) { @Override public String[] list() { return null; } }).liste("")).getMessage());
    }

    /** Fremde Dateien, die jemand vorher ins Fach gelegt hat, sperren das Senden nicht und bleiben unberührt; Dateien des Tresors in jeder Tiefe schon. */
    @Test public void fremdeDateienImNeuenFachSperrenNicht() throws Exception {
        String[] fremde = {"desktop.ini", ".nomedia", "Thumbs.db", ".DS_Store", "Rechnung.pdf", "Vertrag 12:30.pdf", "Notiz ohne Endung", "daten.json"};
        String[] eigene = {"0b0f6d3e-1111-4222-8333-444455556666.fpt", "irgendwas.FPT", "x.fpt (1)", "x.fpt.part", "v-00000000000000000001-x", "neu-x", "beiseite-abgeschnitten-x", "fach-" + FACH + ".json", "fach-" + FACH + ".json.kaputt"};
        for (String n : fremde) for (boolean tief : new boolean[] {false, true}) {
            Lage l = new Lage(); String f = l.p.fremd("w", "Eingang-Familienakte", true, "").kennung, wo = n + (tief ? " im Unterordner" : ""); if (tief) f = l.p.fremd(l.p.fremd(f, "Meine Ablage", true, "").kennung, "2026", true, "").kennung;
            Probe.Dok d = l.p.fremd(f, n, false, "fremd");
            try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) { Eintrag e = anFa(t, "x"); assertEquals(wo, "Hallo", text(new Uebergaben(fa).lesen(e.id))); }
            assertSame(wo, d, l.p.suche(f, n)); assertEquals(wo, "fremd", text(d.daten));
        }
        for (String n : eigene) for (boolean tief : new boolean[] {false, true}) {
            Lage l = new Lage(); String f = l.p.fremd("w", "Eingang-Familienakte", true, "").kennung; if (tief) f = l.p.fremd(l.p.fremd(f, "Meine Ablage", true, "").kennung, "2026", true, "").kennung; l.p.fremd(f, n, false, "x");
            try (TresorOrdner t = l.offen("workflow-pdf-pro")) { erwartet("TRESOR_FACH_SCHLUESSEL_FEHLT", () -> anFa(t, "x")); }
            assertNull(n, l.p.suche(l.p.suche("w", "Tresorordner").kennung, FACHDATEI));
        }
        // Ein echter Brief, dessen Schlüsseldatei verloren ging, neben fremden Dateien: weiter ein Fehler.
        Lage l = new Lage(); try (TresorOrdner t = l.offen("workflow-pdf-pro")) { anFa(t, "eins"); }
        String v = l.p.suche("w", "Tresorordner").kennung; l.p.weg(l.p.suche(v, FACHDATEI).kennung); l.p.weg(l.p.suche(l.p.suche(v, "verzeichnis").kennung, FACH).kennung); l.p.fremd(l.p.suche("w", "Eingang-Familienakte").kennung, "desktop.ini", false, "");
        try (TresorOrdner t = l.offen("workflow-pdf-pro")) { erwartet("TRESOR_FACH_SCHLUESSEL_FEHLT", () -> anFa(t, "zwei")); }
    }

    /** Die Schlüsseldatei verschwindet oder wird ausgetauscht, während die App offen ist: laut, und nichts wird geschrieben. */
    @Test public void schluesseldateiAendertSichMittenInDerSitzung() throws Exception {
        for (int fall = 0; fall < 4; fall++) {
            Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung, wo = "Fall " + fall; boolean weg = fall % 2 == 0;
            try (TresorOrdner t = l.offen("workflow-pdf-pro")) {
                anFa(t, "eins"); Probe.Dok d = l.p.suche(v, FACHDATEI); byte[] heil = d.daten; byte[] fremder;
                { Lage m = new Lage(); m.p.doks.clear(); Probe q = l.p.kopie(); q.weg(q.suche("w", "Eingang-Familienakte").kennung); q.weg(q.suche(q.suche(q.suche("w", "Tresorordner").kennung, "verzeichnis").kennung, FACH).kennung); q.weg(q.suche(v, FACHDATEI).kennung);
                    try (TresorOrdner x = l.offen(q, "workflow-pdf-pro")) { x.fachAnlegen(FACH); } fremder = q.suche(v, FACHDATEI).daten; }
                Runnable tausch = () -> { if (weg) l.p.weg(d.kennung); else d.daten = fremder; };
                if (fall < 2) tausch.run(); else l.p.vorDemDok = tausch; // sofort, oder erst nachdem die Datei geschrieben ist, vor dem Verzeichnis
                if (fall >= 2) { erwartetEinen(wo, () -> anFa(t, "zwei")); }
                else { Map<String, byte[]> vorher = l.p.dateien(); l.p.vorDemDok = () -> { throw new AssertionError(wo + ": Datei angelegt"); }; erwartet(weg ? "TRESOR_FACH_SCHLUESSEL_FEHLT" : "TRESOR_FACH_SCHLUESSEL_ANDERS", () -> anFa(t, "zwei")); l.p.vorDemDok = null; assertEquals(wo + ": nichts geschrieben", vorher.keySet(), l.p.dateien().keySet()); }
                assertEquals(wo + ": kein zweiter Schlüssel", weg ? null : d, l.p.suche(v, FACHDATEI));
                if (weg) l.p.fremd(v, FACHDATEI, false, "").daten = heil; else d.daten = heil;
                try (TresorOrdner fa = l.offen("familienakte")) { assertEquals(wo, 1, new Uebergaben(fa).offen().size()); }
                anFa(t, "zwei");
            }
        }
    }
    private static void erwartetEinen(String wo, org.junit.function.ThrowingRunnable r) { String c = assertThrows(wo, IOException.class, r).getMessage(); assertTrue(wo + ": " + c, c.startsWith("TRESOR_FACH_SCHLUESSEL_")); }

    /** Ein einzelner (oder ein bleibender) Lesefehler, nachdem der Kopf steht: Der Tresor muss mit seinem Passwort aufgehen. */
    @Test public void lesefehlerNachDemKopf() throws Exception {
        for (boolean bleibt : new boolean[] {false, true}) for (int n = 1; ; n++) {
            Probe p = new Probe(); p.lesefehlerBleibt = bleibt; String kw = "Erfundenes Kennwort 1"; p.lesefehlerBei = "tresorordner.json"; p.lesefehlerNr = n; boolean durch = false;
            try { TresorOrdner.anlegen(new DokumentAblage(p, "w"), "familienakte", kw).close(); durch = true; } catch (IOException erwartet) { }
            if (p.lesefehlerNr > 0) { assertTrue(durch && n > 3); break; }
            p.lesefehlerBei = null;
            if (!TresorOrdner.vorhanden(new DokumentAblage(p, "w"))) TresorOrdner.anlegen(new DokumentAblage(p, "w"), "familienakte", kw).close();
            TresorOrdner.oeffnen(new DokumentAblage(p, "w"), "familienakte", kw).close();
        }
    }

    @Test public void zweiAppsLegenDasselbeFachAnGenauEinSchluessel() throws Exception {
        // Die andere App ist im ungünstigsten Augenblick schneller: vor dem Umbenennen, im Umbenennen („ (1)“), beim direkten Anlegen.
        for (int fall = 0; fall < 3; fall++) {
            Lage l = new Lage(); l.p.kannUmbenennen = fall != 2; String wo = "Fall " + fall, v = l.p.suche("w", "Tresorordner").kennung;
            try (TresorOrdner wpp = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                Runnable andere = () -> { try { fa.fachAnlegen(FACH); fa.ablegen(FACH, "", "fa.txt", "text/plain", 1, new ByteArrayInputStream("von FA".getBytes(StandardCharsets.UTF_8)), ""); } catch (IOException e) { throw new AssertionError(e); } };
                if (fall == 0) l.p.vorDemZwischen = andere; else if (fall == 1) l.p.imUmbenennen = andere; else l.p.vorDemFach = andere;
                wpp.fachAnlegen(FACH); byte[] datei = l.p.suche(v, FACHDATEI).daten.clone(); wpp.ablegen(FACH, "", "wpp.txt", "text/plain", 1, new ByteArrayInputStream("von WPP".getBytes(StandardCharsets.UTF_8)), "");
                assertArrayEquals(wo, fa.fachSchluessel(FACH), wpp.fachSchluessel(FACH)); assertArrayEquals(wo, datei, l.p.suche(v, FACHDATEI).daten);
                try (TresorOrdner frisch = l.offen("private-brain")) { List<Eintrag> alle = frisch.verzeichnis(FACH); assertEquals(wo, 2, alle.size()); for (Eintrag e : alle) try (java.io.InputStream in = frisch.oeffnen(FACH, e)) { assertTrue(text(in.readAllBytes()).startsWith("von ")); } }
                for (String n : l.p.dateien().keySet()) assertFalse(wo + ": " + n, n.contains(FACHDATEI) && !n.equals(FACHDATEI));
            }
        }
    }

    @Test public void zweiAppsLegenDenTresorAnGenauEinKopf() throws Exception {
        Probe p = new Probe(); String kw = "Erfundenes Kennwort 1"; p.imUmbenennenVon = "tresorordner.json";
        p.imUmbenennen = () -> { try { TresorOrdner.anlegen(new DokumentAblage(p, "w"), "familienakte", kw).close(); } catch (IOException e) { throw new AssertionError(e); } };
        erwartet("TRESOR_DA", () -> TresorOrdner.anlegen(new DokumentAblage(p, "w"), "workflow-pdf-pro", kw));
        TresorOrdner.oeffnen(new DokumentAblage(p, "w"), "workflow-pdf-pro", kw).close(); int plaetze = 0; for (String n : p.dateien().keySet()) if (n.startsWith("kennwort-")) plaetze++; assertEquals("nur der Platz des geltenden Tresors", 1, plaetze);
        for (int stelle = 0; ; stelle++) {
            Probe q = new Probe(); boolean durch = false; try { q.bisTot = stelle; TresorOrdner.anlegen(new DokumentAblage(q, "w"), "familienakte", kw).close(); durch = true; } catch (Probe.HartBeendet tot) { }
            q.bisTot = -1; q.tot = false; if (durch) break;
            if (!TresorOrdner.vorhanden(new DokumentAblage(q, "w"))) TresorOrdner.anlegen(new DokumentAblage(q, "w"), "familienakte", kw).close();
            TresorOrdner.oeffnen(new DokumentAblage(q, "w"), "familienakte", kw).close();
        }
    }

    @Test public void umbenennenGelingtMeldetAberFehler() throws Exception {
        for (int art = 0; art < 3; art++) { // Fehler gemeldet · danach lässt sich nichts auflisten · beides
            Lage l = new Lage(); l.p.umbenennenMeldetFehler = art != 1; l.p.danachListeKaputt = art != 0; String wo = "Art " + art; Eintrag gesendet = null;
            try (TresorOrdner fa = l.offen("familienakte")) {
                try { gesendet = Lage.senden(fa, "drei"); } catch (IOException e) { assertEquals(wo + ": ist der neue Stand nachlesbar da, ist Aufräumen kein Fehler", 2, art); }
                l.p.danachListeKaputt = l.p.listeKaputt = false;
                // Was im Verzeichnis steht, ist auch da, und Senden geht wieder.
                try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { Uebergaben u = new Uebergaben(wpp); for (Map<String, Object> m : u.offen()) u.lesen((String) m.get("entryId")); }
                Eintrag nochmal = Lage.senden(fa, "drei"); if (gesendet != null) assertEquals(wo, gesendet.id, nochmal.id);
                try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { Uebergaben u = new Uebergaben(wpp); assertEquals(wo, 3, u.offen().size()); assertEquals(wo, "%PDF drei", text(u.lesen(nochmal.id))); }
                int dateien = 0; for (Probe.Dok d : l.p.doks.values()) if (d.name.endsWith(".fpt") && l.p.doks.get(d.eltern).name.equals("drei")) dateien++;
                assertEquals(wo + ": eine Datei, nicht zwei", 1, dateien);
                if (art == 0) assertNotEquals("kein zweiter Stand mit derselben Nummer", l.staende().get(0).name.substring(0, 22), l.staende().get(1).name.substring(0, 22));
            }
        }
    }

    @Test public void aendertSichDerStandZwischenLesenUndSchreibenGehtNichtsVerloren() throws Exception {
        // Erst halb (eine ältere Fassung auf dem anderen Gerät schreibt noch), beim Schreiben vollständig: „zwei“ darf nicht verschwinden.
        Lage l = new Lage(); Probe.Dok neu = l.neuesterStand(); byte[] gut = neu.daten; neu.daten = Arrays.copyOf(gut, 300);
        try (TresorOrdner fa = l.offen("familienakte"); TresorOrdner wpp = l.offen("workflow-pdf-pro")) {
            fa.heilenErlauben(); l.p.vorDemStand = () -> neu.daten = gut; Lage.senden(fa, "drei");
            assertEquals(3, new Uebergaben(wpp).offen().size()); assertTrue("nichts beiseitegelegt, der Stand war gut", l.staende().size() == 3);
        }
        // Dieselbe App auf einem zweiten Gerät schreibt dazwischen einen neueren Stand.
        Lage m = new Lage();
        try (TresorOrdner fa = m.offen("familienakte"); TresorOrdner zweites = m.offen("familienakte"); TresorOrdner wpp = m.offen("workflow-pdf-pro")) {
            m.p.vorDemStand = () -> { try { Lage.senden(zweites, "vier"); } catch (IOException e) { throw new AssertionError(e); } }; Lage.senden(fa, "drei");
            assertEquals(4, new Uebergaben(wpp).offen().size());
        }
    }

    @Test public void halberKennwortPlatzSperrtNichtAus() throws Exception {
        Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung;
        for (String u : new String[] {"00000000-0000-0000-0000-000000000000", "ffffffff-ffff-ffff-ffff-ffffffffffff"}) l.p.fremd(v, "kennwort-" + u + ".json", false, "{\"format\":\"famil");
        TresorOrdner.oeffnen(new DokumentAblage(l.p, "w"), "familienakte", "Erfundenes Kennwort 1").close();
        // Vertippt bleibt „falsches Passwort“ (neuer Versuch), der halbe Platz ist nur ein Zusatz.
        IOException e = assertThrows(IOException.class, () -> TresorOrdner.oeffnen(new DokumentAblage(l.p, "w"), "familienakte", "Falsches Kennwort 1"));
        assertEquals("TRESOR_PASSWORT_FALSCH", e.getMessage()); assertTrue(TresorOrdner.PasswortFalsch.mitHalbemPlatz(e));
        e = assertThrows(IOException.class, () -> TresorOrdner.oeffnen(new DokumentAblage(new Lage().p, "w"), "familienakte", "Falsches Kennwort 1"));
        assertEquals("TRESOR_PASSWORT_FALSCH", e.getMessage()); assertFalse(TresorOrdner.PasswortFalsch.mitHalbemPlatz(e));
        l.p.abgezogen = true; erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> TresorOrdner.oeffnen(new DokumentAblage(l.p, "w"), "familienakte", "Erfundenes Kennwort 1"));
    }

    /** Zwei Briefe gesendet; zwei Stände des Verzeichnisses. */
    private static final class Lage {
        final Probe p = new Probe(); final byte[] haupt; final Eintrag eins, zwei;
        Lage() throws IOException {
            try (TresorOrdner fa = TresorOrdner.anlegen(new DokumentAblage(p, "w"), "familienakte", "Erfundenes Kennwort 1")) {
                eins = senden(fa, "eins"); zwei = senden(fa, "zwei"); haupt = fa.hauptschluesselKopie();
            }
        }
        static Eintrag senden(TresorOrdner t, String id) throws IOException { return new Uebergaben(t).senden("workflow-pdf-pro", id, "akte-" + id, "", id + ".pdf", "application/pdf", new ByteArrayInputStream(("%PDF " + id).getBytes(StandardCharsets.UTF_8))); }
        TresorOrdner offen(Probe p, String app) throws IOException { return TresorOrdner.mitHauptschluessel(new DokumentAblage(p, "w"), app, haupt); }
        TresorOrdner offen(String app) throws IOException { return offen(p, app); }
        List<Probe.Dok> staende() { List<Probe.Dok> l = new ArrayList<>(); for (Probe.Dok d : p.doks.values()) if (d.name.startsWith("v-")) l.add(d); l.sort((x, y) -> y.name.compareTo(x.name)); return l; }
        Probe.Dok neuesterStand() { return staende().get(0); }
    }

    @Test public void geheiltWirdNurEngUndNieStill() throws Exception {
        Lage l = new Lage(); Probe.Dok neu = l.neuesterStand(); byte[] gut = neu.daten.clone();
        neu.daten = Arrays.copyOf(gut, gut.length / 2);
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { erwartet("TRESOR_BESCHAEDIGT", () -> new Uebergaben(wpp).offen()); assertTrue(wpp.hinweise().isEmpty()); }
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) {
            wpp.heilenErlauben(); assertEquals(1, new Uebergaben(wpp).offen().size()); new Uebergaben(wpp).offen();
            List<Map<String, Object>> h = wpp.hinweise(); assertEquals("je Stand einmal", 1, h.size()); assertEquals("bleibt, bis er gezeigt wurde", 1, wpp.hinweise().size()); wpp.hinweiseGezeigt(Arrays.asList(h.get(0).get("schluessel"))); new Uebergaben(wpp).offen(); assertTrue(wpp.hinweise().isEmpty());
            assertEquals("abgeschnitten", h.get(0).get("art")); assertEquals(2L, h.get(0).get("revision")); assertEquals(1L, h.get(0).get("genommen")); assertEquals("familienakte", h.get(0).get("schreiber"));
            assertTrue("Lesen ändert nichts im fremden Ordner", l.p.doks.containsValue(neu) && neu.name.startsWith("v-"));
        }
        neu.daten = gut.clone(); neu.daten[gut.length / 2] ^= 4;
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { wpp.heilenErlauben(); new Uebergaben(wpp).offen(); assertEquals("veraendert", wpp.hinweise().get(0).get("art")); }
        // Zwei unlesbare Stände: der Fehler bleibt.
        Probe.Dok davor = l.staende().get(1); byte[] gutDavor = davor.daten.clone(); davor.daten[davor.daten.length / 2] ^= 4;
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            wpp.heilenErlauben(); fa.heilenErlauben(); int zahl = l.p.doks.size();
            erwartet("TRESOR_BESCHAEDIGT", () -> new Uebergaben(wpp).offen()); erwartet("TRESOR_BESCHAEDIGT", () -> Lage.senden(fa, "drei"));
            assertTrue(wpp.hinweise().isEmpty()); assertEquals(zahl, l.p.doks.size());
        }
        davor.daten = gutDavor;
        Lage drei = new Lage(); try (TresorOrdner fa = drei.offen("familienakte")) { Lage.senden(fa, "drei"); } // auch wenn darunter noch ein guter liegt
        for (int i = 0; i < 2; i++) { byte[] d = drei.staende().get(i).daten; d[d.length / 2] ^= 4; }
        try (TresorOrdner wpp = drei.offen("workflow-pdf-pro")) { wpp.heilenErlauben(); erwartet("TRESOR_BESCHAEDIGT", () -> new Uebergaben(wpp).offen()); assertTrue(wpp.hinweise().isEmpty()); }
        // Nicht erreichbar ist nie „beschädigt“ und fällt nie zurück.
        neu.daten = gut.clone();
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) {
            wpp.heilenErlauben(); wpp.verzeichnis("eingang-workflowpdf");
            l.p.abgezogen = true; erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> new Uebergaben(wpp).offen()); l.p.abgezogen = false;
            // Mitten im Lesen abgezogen: die Bytes fehlen, danach ist auch der Kopf nicht mehr da.
            neu.daten = Arrays.copyOf(gut, 100); l.p.abgezogenNachFehler = true; erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> new Uebergaben(wpp).offen());
            assertTrue(wpp.hinweise().isEmpty());
        }
        l.p.abgezogen = false; l.p.nachFehler = 0; // auch eine App, die nicht heilt, nennt es beim richtigen Namen
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { erwartet("TRESOR_ORDNER_NICHT_ERREICHBAR", () -> new Uebergaben(wpp).offen()); }
    }

    @Test public void eineAndereAppSchreibtGerade() throws Exception {
        // Eine ältere Fassung schreibt den Stand noch direkt: Wer genau dann liest, wartet kurz, statt „beschädigt“ zu melden oder zurückzufallen.
        TresorOrdner.wartenMs = 400; Lage l = new Lage(); Probe.Dok neu = l.neuesterStand(); byte[] gut = neu.daten; neu.daten = Arrays.copyOf(gut, 300);
        Thread t = new Thread(() -> { try { Thread.sleep(150); } catch (InterruptedException e) { } neu.daten = gut; }); 
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { wpp.heilenErlauben(); wpp.fachSchluessel("eingang-workflowpdf"); t.start(); assertEquals(2, new Uebergaben(wpp).offen().size()); assertTrue(wpp.hinweise().isEmpty()); }
        t.join();
        // Zwei Sender zugleich im selben Fach, und Reste: nur eigene Zwischendateien mit kleinerer Nummer gehen.
        try (TresorOrdner fa = l.offen("familienakte"); TresorOrdner pb = l.offen(Fach.PRIVATE_BRAIN_APP); TresorOrdner wpp = l.offen("workflow-pdf-pro")) {
            Lage.senden(pb, "pb-eins"); String u = "-11111111-1111-1111-1111-111111111111.fpt", eigen = neu.eltern, fremd = null;
            for (Probe.Dok d : l.p.doks.values()) if (d.name.startsWith("v-") && !d.eltern.equals(eigen)) fremd = d.eltern;
            l.p.fremd(eigen, "neu-00000000000000000002" + u, false, "alt"); l.p.fremd(eigen, "neu-00000000000000000003" + u, false, "läuft"); l.p.fremd(fremd, "neu-00000000000000000001" + u, false, "fremd");
            Lage.senden(fa, "drei");
            assertNull(l.p.suche(eigen, "neu-00000000000000000002" + u)); assertNotNull(l.p.suche(eigen, "neu-00000000000000000003" + u)); assertNotNull(l.p.suche(fremd, "neu-00000000000000000001" + u));
            Lage.senden(pb, "pb-zwei"); assertEquals(5, new Uebergaben(wpp).offen().size());
        }
    }

    @Test public void ohneEintragWirdGenanntUndNichtDoppeltUebernommen() throws Exception {
        Lage l = new Lage();
        try (TresorOrdner wpp = l.offen("workflow-pdf-pro")) { new Uebergaben(wpp).quittieren(l.zwei.id, l.zwei.sha256); }
        l.neuesterStand().daten = Arrays.copyOf(l.neuesterStand().daten, 300);
        {
            Probe p = l.p.kopie();
            try (TresorOrdner fa = l.offen(p, "familienakte"); TresorOrdner wpp = l.offen(p, "workflow-pdf-pro")) {
                fa.heilenErlauben(); Lage.senden(fa, "drei"); assertTrue(fa.hatBeiseite("eingang-workflowpdf"));
                List<Map<String, Object>> o = fa.ohneEintrag("eingang-workflowpdf");
                assertEquals(1, o.size()); assertEquals(l.zwei.id, o.get(0).get("id")); assertEquals(true, o.get(0).get("quittiert")); assertEquals(true, o.get(0).get("lesbar"));
                int zahl = p.dateien().size();
                Eintrag wieder = Lage.senden(fa, "zwei"); assertEquals("Bezug, Dokument und Name bleiben", l.zwei.auszug + l.zwei.name + l.zwei.art, wieder.auszug + wieder.name + wieder.art);
                assertEquals("dieselbe Kennung, die Quittung gilt weiter", l.zwei.id, wieder.id); assertTrue(new Uebergaben(fa).bestaetigt("workflow-pdf-pro", wieder.id));
                assertEquals("keine zweite Datei, nur ein Stand mehr", zahl, p.dateien().size() - (p.dateien().size() > zahl ? 1 : 0));
                List<Map<String, Object>> offen = new Uebergaben(wpp).offen(); assertEquals(2, offen.size()); for (Map<String, Object> m : offen) assertNotEquals(l.zwei.id, m.get("entryId"));
                assertTrue(fa.ohneEintrag("eingang-workflowpdf").isEmpty()); assertEquals("%PDF zwei", text(new Uebergaben(wpp).lesen(l.zwei.id)));
                assertEquals("ein drittes Mal: derselbe Brief", l.zwei.id, Lage.senden(fa, "zwei").id);
            }
        }
        // Schon quittiert, aber anderer Inhalt unter derselben Kennung: nicht still ein zweites Mal.
        try (TresorOrdner fa = l.offen("familienakte")) {
            fa.heilenErlauben();
            erwartet("TRESOR_UEBERGABE_KONFLIKT", () -> new Uebergaben(fa).senden("workflow-pdf-pro", "zwei", "akte-zwei", "", "zwei.pdf", "application/pdf", new ByteArrayInputStream(new byte[] {1})));
        }
    }

    @Test public void passwortAendernHartBeendetSperrtNieAus() throws Exception {
        Probe vorlage = new Probe(); TresorOrdner.anlegen(new DokumentAblage(vorlage, "w"), "familienakte", "Erfundenes Kennwort 1").close();
        for (int stelle = 0; ; stelle++) {
            Probe p = vorlage.kopie(); boolean durch = false;
            try (TresorOrdner t = TresorOrdner.oeffnen(new DokumentAblage(p, "w"), "familienakte", "Erfundenes Kennwort 1")) { p.bisTot = stelle; t.passwortAendern("Erfundenes Kennwort 2"); durch = true; } catch (Probe.HartBeendet tot) { }
            p.bisTot = -1; p.tot = false;
            int auf = 0; for (String kw : new String[] {"Erfundenes Kennwort 1", "Erfundenes Kennwort 2"})
                try { TresorOrdner.oeffnen(new DokumentAblage(p, "w"), "familienakte", kw).close(); auf++; } catch (IOException x) { assertEquals("Stelle " + stelle, "TRESOR_PASSWORT_FALSCH", x.getMessage()); }
            assertTrue("Stelle " + stelle + ": kein Passwort öffnet", auf >= 1);
            // Schon verteilte Apps bis 1.0.36 sperrt schon ein halber Platz aus: unter dem gültigen Namen darf nie einer liegen.
            for (Map.Entry<String, byte[]> x : p.dateien().entrySet()) if (x.getKey().startsWith("kennwort-")) assertTrue("Stelle " + stelle + ": halber Platz", text(x.getValue()).endsWith("}"));
            if (durch) { assertEquals(1, auf); break; }
        }
    }

    @Test public void abgeschnittenUndVeraendertWerdenUnterschieden() throws Exception {
        Lage l = new Lage();
        for (int eintraege : new int[] {1, 2, 1500}) { // 1500 Einträge: mehr als ein Block
            byte[] k = VaultCrypto.random(32); StringBuilder t = new StringBuilder("{\"eintraege\":["); for (int i = 0; i < eintraege; i++) t.append(i == 0 ? "" : ",").append(Json.schreiben(l.zwei.alsMap())); t.append("]}");
            ByteArrayOutputStream o = new ByteArrayOutputStream(); try (VaultCrypto.Writer w = new VaultCrypto.Writer(o, k, "x", Long.MAX_VALUE)) { w.write(t.toString().getBytes(StandardCharsets.UTF_8)); }
            byte[] d = o.toByteArray(); java.util.Random z = new java.util.Random(3); int falsch = 0, falschV = 0;
            for (int i = 0; i < 60; i++) { int n = z.nextInt(d.length); if (!"abgeschnitten".equals(StandBefund.art(Arrays.copyOf(d, n), k, "x"))) falsch++; if (n < d.length - 16) assertEquals("Rest Nullen ab " + n, "abgeschnitten", n < 9 ? "abgeschnitten" : StandBefund.art(Arrays.copyOf(Arrays.copyOf(d, n), d.length), k, "x")); }
            assertTrue(falsch + " Schnitte falsch benannt", falsch <= 1);
            for (int i = 0; i < 60; i++) { byte[] v = d.clone(); v[z.nextInt(d.length - 18)] ^= 1; if (!"veraendert".equals(StandBefund.art(v, k, "x"))) falschV++; }
            assertTrue(falschV + " Veränderungen falsch benannt", falschV <= 3);
            assertEquals("anderer Zusammenhang", "veraendert", StandBefund.art(d, k, "y"));
        }
    }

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

    // ---------- Viele Briefe auf einmal ----------
    private static Uebergaben.Brief brief(String id, String text) { return new Uebergaben.Brief(id, "dok-" + id, "", id + ".txt", "text/plain", () -> new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8))); }
    private static List<Uebergaben.Brief> briefe(int von, int bis) { List<Uebergaben.Brief> l = new ArrayList<>(); for (int i = von; i < bis; i++) l.add(brief("b" + i, "Brief " + i)); return l; }
    private static String staende(List<Map<String, Object>> aus) { StringBuilder b = new StringBuilder(); for (Map<String, Object> m : aus) b.append(((String) m.get("stand")).charAt(0)); return b.toString(); }
    private static java.util.Set<String> angekommen(TresorOrdner empfaenger) throws IOException {
        Uebergaben u = new Uebergaben(empfaenger); java.util.Set<String> ids = new java.util.TreeSet<>();
        for (Map<String, Object> m : u.offen()) { String id = (String) ((Map<?, ?>) m.get("vertrag")).get("id"); assertEquals("Brief " + id.substring(1), text(u.lesen((String) m.get("entryId")))); assertTrue("doppelt: " + id, ids.add(id)); }
        return ids;
    }

    @Test public void sammelSendenInPaeckchenMitJeEinemStand() throws Exception {
        Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung; List<Integer> schritte = new ArrayList<>();
        try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            Uebergaben u = new Uebergaben(t); u.senden("familienakte", "b3", "dok-b3", "", "b3.txt", "text/plain", new ByteArrayInputStream("Brief 3".getBytes(StandardCharsets.UTF_8)));
            List<Uebergaben.Brief> l1 = briefe(0, 120);
            l1.set(5, new Uebergaben.Brief("../b5", "dok", "", "x", "text/plain", () -> null)); // Kennung ungültig
            l1.set(6, new Uebergaben.Brief("b6", "dok-b6", "", "b6.txt", "text/plain", () -> { throw new java.io.FileNotFoundException("/geheim/b6"); }));
            l1.set(7, brief("b8", "anderer Inhalt, gleiche Kennung")); // b8 kommt danach in derselben Liste
            l1.set(9, new Uebergaben.Brief("b9", "dok-b9", "", "b9.txt", "text/plain", () -> { throw new SecurityException("Freigabe weg"); }));
            l1.add(brief("b10", "Brief 10")); // zweimal in der Liste
            long rev = hoechsteRevision(l.p, v); List<Map<String, Object>> aus = u.sendenAlle("familienakte", l1, (f, g) -> { assertEquals(121, g); schritte.add(f); return true; });
            assertEquals("gggs" + "g" + "ffg" + "ff" + String.join("", java.util.Collections.nCopies(110, "g")) + "s", staende(aus));
            assertEquals("TRESOR_UEBERGABE_KENNUNG", aus.get(5).get("grund")); assertEquals("kein Pfad nach außen", "TRESOR_UEBERGABE_QUELLE", aus.get(6).get("grund")); assertEquals("TRESOR_UEBERGABE_KONFLIKT", aus.get(8).get("grund")); assertEquals("TRESOR_UEBERGABE_QUELLE", aus.get(9).get("grund"));
            assertEquals("je Päckchen ein Stand", rev + 3, hoechsteRevision(l.p, v)); assertEquals(122, schritte.size()); for (int i = 0; i < 122; i++) assertEquals(i, (int) schritte.get(i));
            assertEquals(116, new Uebergaben(fa).offen().size()); assertEquals(aus.get(10).get("entryId"), aus.get(120).get("entryId"));
            assertTrue("noch einmal: nichts Neues", staende(u.sendenAlle("familienakte", briefe(10, 120), null)).matches("s{110}")); assertEquals(rev + 3, hoechsteRevision(l.p, v));
            // Auch nach Größe wird geteilt.
            long alt = Uebergaben.paketBytes; try { Uebergaben.paketBytes = 20; u.sendenAlle("familienakte", briefe(200, 206), null); } finally { Uebergaben.paketBytes = alt; }
            assertEquals("je 3 Briefe (8 Zeichen) ein Stand", rev + 5, hoechsteRevision(l.p, v));
            assertTrue(u.sendenAlle("familienakte", new ArrayList<>(), null).isEmpty()); assertEquals(rev + 5, hoechsteRevision(l.p, v));
        }
    }
    private static long hoechsteRevision(Probe p, String verwaltung) {
        long r = 0; String o = p.suche(p.suche(p.suche(verwaltung, "verzeichnis").kennung, FACH).kennung, "workflow-pdf-pro").kennung;
        for (Probe.Dok d : p.doks.values()) if (d.eltern.equals(o) && d.name.startsWith("v-")) r = Math.max(r, Long.parseLong(d.name.substring(2, 22))); return r;
    }

    @Test public void sammelSendenAbbrechenUndFehlerDesTresors() throws Exception {
        Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung;
        try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            Uebergaben u = new Uebergaben(t);
            assertEquals("Abbrechen: was fertig ist, wird eingetragen", "ggggggg" + "ooooo", staende(u.sendenAlle("familienakte", briefe(0, 12), (f, g) -> f < 7))); assertEquals(7, angekommen(fa).size());
            // Der Tresor geht im zweiten Päckchen nicht mehr: das erste bleibt, das zweite kommt ganz weg, der Rest bleibt offen.
            Probe.Dok d = l.p.suche(v, FACHDATEI); byte[] heil = d.daten; int[] n = {0}; Map<String, byte[]>[] dateien = new Map[1];
            List<Map<String, Object>> aus = u.sendenAlle("familienakte", briefe(20, 180), (f, g) -> { if (f == 50) dateien[0] = l.p.dateien(); if (f == 60) d.daten = "{}".getBytes(StandardCharsets.UTF_8); return true; });
            d.daten = heil;
            assertEquals(String.join("", java.util.Collections.nCopies(50, "g")) + String.join("", java.util.Collections.nCopies(11, "f")) + String.join("", java.util.Collections.nCopies(99, "o")), staende(aus));
            assertEquals("TRESOR_BESCHAEDIGT", aus.get(55).get("grund")); assertEquals("nichts bleibt liegen", dateien[0].keySet(), l.p.dateien().keySet()); assertEquals(57, angekommen(fa).size());
            // Beim Eintragen selbst.
            l.p.vorDemStand = () -> d.daten = "{}".getBytes(StandardCharsets.UTF_8); String s = staende(u.sendenAlle("familienakte", briefe(300, 303), null)); d.daten = heil; // zu spät getauscht: der Stand steht
            assertTrue(s, s.matches("g{3}|f{3}")); assertTrue(staende(u.sendenAlle("familienakte", briefe(300, 303), null)).matches("[gs]{3}")); assertEquals(60, angekommen(fa).size());
        }
    }

    /** Hartes Ende an jeder Stelle: jedes Päckchen ist ganz oder gar nicht da, die Dateien bleiben auffindbar, erneutes Senden macht nichts doppelt. */
    @Test public void sammelSendenHartBeendet() throws Exception {
        for (boolean umbenennen : new boolean[] {true, false}) {
            Lage l = new Lage(); try (TresorOrdner t = l.offen("workflow-pdf-pro")) { new Uebergaben(t).sendenAlle("familienakte", briefe(90, 91), null); }
            String vorName = l.p.kinder(l.p.suche(l.p.suche(l.p.suche("w", "Eingang-Familienakte").kennung, "Uebergaben").kennung, "b90").kennung).get(0).name;
            long alt = Uebergaben.paketBytes; Uebergaben.paketBytes = 15; boolean mitten = false, ohne = false;
            try {
                for (int stelle = 0; ; stelle++) {
                    Probe p = l.p.kopie(); p.kannUmbenennen = umbenennen; boolean durch = false; String wo = (umbenennen ? "" : "ohne Umbenennen, ") + "Stelle " + stelle;
                    try (TresorOrdner t = l.offen(p, "workflow-pdf-pro")) { p.bisTot = stelle; new Uebergaben(t).sendenAlle("familienakte", briefe(10, 14), null); durch = true; } catch (Probe.HartBeendet tot) { }
                    p.bisTot = -1; p.tot = false; if (durch) { assertTrue(stelle > 30); break; }
                    try (TresorOrdner t = l.offen(p, "workflow-pdf-pro"); TresorOrdner fa = l.offen(p, "familienakte")) {
                        t.heilenErlauben(); fa.heilenErlauben(); int da = angekommen(fa).size() - 1; assertTrue(wo + ": " + da, da == 0 || da == 2 || da == 4); mitten |= da == 2;
                        ohne |= !t.ohneEintrag(FACH).isEmpty();
                        String s = staende(new Uebergaben(t).sendenAlle("familienakte", briefe(10, 14), null)); assertTrue(wo + ": " + s, s.matches("[gs]{4}")); assertEquals(wo, 5, angekommen(fa).size());
                        java.util.Set<String> ganze = new java.util.HashSet<>(); // vollständige Dateien sind hier alle gleich lang
                        for (Probe.Dok d : p.doks.values()) if (d.name.matches("[0-9a-f-]{36}\\.fpt") && d.daten.length == p.suche(p.suche(p.suche(p.suche("w", "Eingang-Familienakte").kennung, "Uebergaben").kennung, "b90").kennung, vorName).daten.length) assertTrue(wo + ": zweite Datei für denselben Brief", ganze.add(d.eltern));
                    }
                }
            } finally { Uebergaben.paketBytes = alt; }
            assertTrue("ein Päckchen da, eines nicht", mitten); assertTrue("Dateien ohne Eintrag kamen vor", ohne);
        }
    }

    @Test public void sammelQuittierenUndSchonDa() throws Exception {
        Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung;
        try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            Uebergaben u = new Uebergaben(t), e = new Uebergaben(fa); List<Map<String, Object>> g = u.sendenAlle("familienakte", briefe(0, 8), null); List<Uebergaben.Quittung> q = new ArrayList<>();
            String[] ids = new String[8], summen = new String[8]; for (int i = 0; i < 8; i++) { ids[i] = (String) g.get(i).get("entryId"); summen[i] = (String) e.beschreibung(ids[i]).get("sha256"); }
            assertNull(u.quittung("familienakte", ids[0]));
            q.add(new Uebergaben.Quittung(ids[0], summen[0], true)); q.add(new Uebergaben.Quittung(ids[1], summen[1], false)); q.add(new Uebergaben.Quittung(ids[2], summen[2], null));
            q.add(new Uebergaben.Quittung(ids[3], summen[4], true)); q.add(new Uebergaben.Quittung("gibt-es-nicht", summen[4], true)); q.add(new Uebergaben.Quittung(ids[4], summen[4], true)); q.add(new Uebergaben.Quittung(ids[5], summen[5], true));
            List<Map<String, Object>> aus = e.quittierenAlle(q, (f, n) -> f < 6);
            assertEquals("qqqffqo", staende(aus)); assertEquals("TRESOR_UEBERGABE_PRUEFSUMME", aus.get(3).get("grund")); assertEquals("TRESOR_UEBERGABE_FEHLT", aus.get(4).get("grund"));
            assertEquals(true, u.quittung("familienakte", ids[0]).get("schonDa")); assertEquals(false, u.quittung("familienakte", ids[1]).get("schonDa")); assertTrue(u.quittung("familienakte", ids[0]).get("am") instanceof Long);
            assertFalse("nicht gesagt", u.quittung("familienakte", ids[2]).containsKey("schonDa")); assertNull(u.quittung("familienakte", ids[3])); assertNull(u.quittung("familienakte", ids[5]));
            // Die erste gilt; noch einmal quittieren ist kein Fehler und ändert nichts.
            assertEquals("q", staende(e.quittierenAlle(q.subList(0, 1), null))); e.quittieren(ids[0], summen[0], false); assertEquals(true, u.quittung("familienakte", ids[0]).get("schonDa"));
            e.quittieren(ids[6], summen[6]); assertFalse(u.quittung("familienakte", ids[6]).containsKey("schonDa"));
            // Halbe Quittung (App endete): übernommen, Rest nicht gesagt.
            l.p.suche(l.p.suche(l.p.suche(v, "marken").kennung, "familienakte").kennung, FACH + "--" + ids[0] + ".json").daten = "{\"for".getBytes(StandardCharsets.UTF_8);
            assertTrue(u.quittung("familienakte", ids[0]).isEmpty()); assertTrue(u.bestaetigt("familienakte", ids[0]));
            try (TresorOrdner fremd = l.offen("private-brain")) { erwartet("TRESOR_UEBERGABE_FREMD", () -> new Uebergaben(fremd).quittung("familienakte", ids[0])); }
            // Tresor weg mitten darin: aufhören, der Rest bleibt offen.
            List<Uebergaben.Quittung> r = Arrays.asList(new Uebergaben.Quittung(ids[3], summen[3], null), new Uebergaben.Quittung(ids[5], summen[5], null), new Uebergaben.Quittung(ids[7], summen[7], null));
            assertEquals("qfo", staende(e.quittierenAlle(r, (f, n) -> { l.p.abgezogen = f == 1; return true; }))); l.p.abgezogen = false; assertEquals("qqq", staende(e.quittierenAlle(r, null)));
        }
    }

    // ---------- Nach der unabhängigen Prüfung von Paketstand 2 ----------
    private static String wieOft(String was, int n) { return String.join("", java.util.Collections.nCopies(n, was)); }

    /** Die Marke steht, nur das Nachlesen scheitert kurz (Karte weg): Wiederholen darf sie nie löschen. */
    @Test public void quittungUeberstehtDasWiederholen() throws Exception {
        for (boolean sammel : new boolean[] {true, false}) {
            Lage l = new Lage(); try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                Uebergaben u = new Uebergaben(t), e = new Uebergaben(fa); String id = (String) u.sendenAlle("familienakte", briefe(1, 2), null).get(0).get("entryId"), sum = (String) e.beschreibung(id).get("sha256");
                List<Uebergaben.Quittung> q = Arrays.asList(new Uebergaben.Quittung(id, sum, true)); l.p.lesefehlerBei = id + ".json"; l.p.lesefehlerNr = 1;
                if (sammel) assertEquals("f", staende(e.quittierenAlle(q, null))); else assertThrows(IOException.class, () -> e.quittieren(id, sum, true));
                l.p.lesefehlerBei = null;
                for (int i = 0; i < 2; i++) { if (sammel) assertEquals("q", staende(e.quittierenAlle(q, null))); else e.quittieren(id, sum, true); assertTrue("Marke noch da", u.bestaetigt("familienakte", id)); assertEquals(true, u.quittung("familienakte", id).get("schonDa")); }
                assertTrue("nicht noch einmal angeboten", e.offen().isEmpty());
            }
        }
    }

    /** Zwei Fenster derselben App senden dasselbe: nie zwei Einträge, nie ein Eintrag ohne Datei, nie eine übrige Datei. */
    @Test public void zweiFensterSendenDasselbe() throws Exception {
        for (int fall = 0; fall < 4; fall++) {
            Lage l = new Lage(); String v = l.p.suche("w", "Tresorordner").kennung, wo = "Fall " + fall; int f0 = fall;
            try (TresorOrdner a = l.offen("workflow-pdf-pro"); TresorOrdner b = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                a.fachAnlegen(FACH); Probe.Dok d = l.p.suche(v, FACHDATEI); byte[] heil = d.daten; Uebergaben ua = new Uebergaben(a), ub = new Uebergaben(b);
                List<Map<String, Object>> aus = ua.sendenAlle("familienakte", briefe(1, 7), (n, g) -> {
                    if (n != 3) return true;
                    try {
                        List<Uebergaben.Brief> l2 = briefe(1, f0 == 0 ? 7 : 3); if (f0 == 1) l2.set(1, brief("b2", "Brief 2, aber anders"));
                        assertTrue(staende(ub.sendenAlle("familienakte", l2, null)).startsWith("gg"));
                        if (f0 == 2) d.daten = "{}".getBytes(StandardCharsets.UTF_8); // A scheitert danach: was B eingetragen hat, bleibt
                        if (f0 == 3) for (Probe.Dok x : new ArrayList<>(l.p.doks.values())) if (x.name.equals("b3")) for (DokumentAblage.Kind k : l.p.kinder(x.kennung)) l.p.weg(k.kennung);
                    } catch (IOException e) { throw new AssertionError(e); }
                    return true;
                });
                d.daten = heil;
                assertEquals(wo, new String[] {"ssssss", "sfgggg", "ffffoo", "ssfggg"}[fall], staende(aus));
                if (fall == 1) assertEquals("TRESOR_UEBERGABE_KONFLIKT", aus.get(1).get("grund")); if (fall == 3) assertEquals("TRESOR_DATEI_FEHLT", aus.get(2).get("grund"));
                for (Map<String, Object> m : new Uebergaben(fa).offen()) new Uebergaben(fa).lesen((String) m.get("entryId")); // jeder Eintrag hat seine Datei
                if (fall != 1) { String s = staende(ua.sendenAlle("familienakte", briefe(1, 7), null)); assertTrue(wo + ": " + s, s.matches("[gs]{6}")); }
                java.util.Set<String> ids = new java.util.HashSet<>(); for (Map<String, Object> m : new Uebergaben(fa).offen()) assertTrue(wo + ": doppelt", ids.add((String) ((Map<?, ?>) m.get("vertrag")).get("id"))); assertEquals(wo, 6, ids.size());
                int dateien = 0; for (Probe.Dok x : l.p.doks.values()) if (x.name.matches("[0-9a-f-]{36}\\.fpt") && l.p.doks.get(x.eltern).name.matches("b[1-6]")) dateien++; assertEquals(wo + ": keine übrige Datei", 6, dateien);
            }
        }
        // Einzeln: B war zwischen Nachsehen und Eintragen schneller.
        for (boolean gleich : new boolean[] {true, false}) {
            Lage l = new Lage(); try (TresorOrdner a = l.offen("workflow-pdf-pro"); TresorOrdner b = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                String[] vonB = new String[1]; a.fachAnlegen(FACH);
                l.p.vorDemDok = () -> { try { vonB[0] = new Uebergaben(b).senden("familienakte", "x", "dok-x", "", "x.txt", "text/plain", new ByteArrayInputStream((gleich ? "Hallo" : "anders").getBytes(StandardCharsets.UTF_8))).id; } catch (IOException e) { throw new AssertionError(e); } };
                if (gleich) { String id = anFa(a, "x").id; assertEquals("der Eintrag von B gilt", vonB[0], id); } else erwartet("TRESOR_UEBERGABE_KONFLIKT", () -> anFa(a, "x"));
                assertEquals(1, new Uebergaben(fa).offen().size()); new Uebergaben(fa).lesen(vonB[0]);
            }
        }
    }

    /** Eine alte, unlesbare Datei beim Brief b2 hält die anderen nicht auf. */
    @Test public void einGestoerterBriefHaeltDieAnderenNichtAuf() throws Exception {
        Lage l = new Lage(); try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            t.fachAnlegen(FACH); l.p.kaputt = l.p.fremd(l.p.fremd(l.p.fremd(l.p.suche("w", "Eingang-Familienakte").kennung, "Uebergaben", true, "").kennung, "b2", true, "").kennung, "0b0f6d3e-1111-4222-8333-444455556666.fpt", false, "alt").kennung;
            for (int i = 0; i < 2; i++) { List<Map<String, Object>> aus = new Uebergaben(t).sendenAlle("familienakte", briefe(0, 120), null); String w = i == 0 ? "g" : "s"; assertEquals(w + w + "f" + wieOft(w, 117), staende(aus)); assertEquals("TRESOR_NICHT_VERFUEGBAR", aus.get(2).get("grund")); }
            assertEquals(119, angekommen(fa).size());
        }
    }

    @Test public void speicherVollBehaeltDasGeschriebene() throws Exception {
        int[] fertig = new int[2];
        for (int fall = 0; fall < 2; fall++) {
            Lage l = new Lage(); char[] gross = new char[fall == 0 ? 60000 : 1500]; Arrays.fill(gross, 'x'); String text = new String(gross); List<Uebergaben.Brief> l1 = new ArrayList<>(); for (int i = 0; i < 40; i++) l1.add(brief("b" + i, text + i));
            try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                t.fachAnlegen(FACH); l.p.platz = fall == 0 ? 60000 * 20 + 40000 : 30000; int vorher = 0; // Fall 1: Die Briefe sind kleiner als ein Verzeichnis-Stand
                List<Map<String, Object>> aus = new Uebergaben(t).sendenAlle("familienakte", l1, null); String s = staende(aus); fertig[fall] = s.replaceAll("[^g]", "").length();
                assertTrue(s, fertig[fall] > (fall == 0 ? 18 : 3) && s.contains("f")); for (Map<String, Object> m : aus) if (m.containsKey("grund")) assertEquals("nicht die Quelle ist schuld", "TRESOR_SPEICHER_VOLL", m.get("grund"));
                assertEquals("gemeldet = angekommen", fertig[fall], new Uebergaben(fa).offen().size());
                l.p.platz = -1; assertTrue(staende(new Uebergaben(t).sendenAlle("familienakte", l1, null)).matches("[gs]{40}")); assertEquals(40, new Uebergaben(fa).offen().size());
            }
        }
    }

    @Test public void gesperrtOderGescheitertNurVersuchtesHeisstFehler() throws Exception {
        for (int fall = 0; fall < 3; fall++) {
            Lage l = new Lage(); int f0 = fall; try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
                List<Map<String, Object>> aus = new Uebergaben(t).sendenAlle("familienakte", briefe(0, 120), (n, g) -> {
                    if (f0 == 0 && n == 55 || f0 == 2 && n == 0) t.close(); // gesperrt
                    if (f0 == 1 && n == 99) l.p.neuScheitert = true; // Eintragen am Ende des zweiten Päckchens
                    return true;
                });
                l.p.neuScheitert = false;
                assertEquals(new String[] {wieOft("g", 50) + wieOft("f", 6) + wieOft("o", 64), wieOft("g", 50) + wieOft("f", 50) + wieOft("o", 20), "f" + wieOft("o", 119)}[fall], staende(aus));
                if (fall != 1) assertEquals("TRESOR_GESPERRT", aus.get(fall == 0 ? 55 : 0).get("grund"));
                try (TresorOrdner neu = l.offen("workflow-pdf-pro")) {
                    assertTrue(staende(new Uebergaben(neu).sendenAlle("familienakte", briefe(0, 120), null)).matches("[gs]{120}")); assertEquals(120, angekommen(fa).size());
                    neu.close(); aus = new Uebergaben(neu).sendenAlle("familienakte", briefe(0, 3), null); assertEquals("schon vorher gesperrt: nichts versucht", "ooo", staende(aus)); assertEquals("TRESOR_GESPERRT", aus.get(0).get("grund"));
                }
            }
        }
        // Wirft die Anzeige der App, ist das Fertige trotzdem eingetragen.
        Lage l = new Lage(); try (TresorOrdner t = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            assertThrows(IllegalStateException.class, () -> new Uebergaben(t).sendenAlle("familienakte", briefe(0, 9), (n, g) -> { if (n == 4) throw new IllegalStateException("Anzeige"); return true; })); assertEquals(4, angekommen(fa).size());
        }
    }

    /** Während A nach einem Fehler aufräumt, trägt ein zweites Fenster eine der Dateien ein: Sie bleibt. */
    @Test public void aufraeumenSiehtVorJederDateiFrischNach() throws Exception {
        Lage l = new Lage(); try (TresorOrdner a = l.offen("workflow-pdf-pro"); TresorOrdner b = l.offen("workflow-pdf-pro"); TresorOrdner fa = l.offen("familienakte")) {
            a.fachAnlegen(FACH); boolean[] lief = new boolean[1];
            l.p.vorDemLoeschen = () -> { l.p.neuScheitert = false; try { assertEquals("g", staende(new Uebergaben(b).sendenAlle("familienakte", briefe(7, 8), null))); lief[0] = true; } catch (IOException e) { throw new AssertionError(e); } };
            assertEquals("ffffffffff", staende(new Uebergaben(a).sendenAlle("familienakte", briefe(0, 10), (n, g) -> { if (n == 9) l.p.neuScheitert = true; return true; }))); assertTrue(lief[0]);
            assertEquals(new java.util.TreeSet<>(Arrays.asList("b7")), angekommen(fa)); // liest auch den Inhalt
        }
    }

    /** Windows nennt „voll“ in der Sprache des Systems: erkannt wird es am freien Platz, nicht am Text. */
    @Test public void speicherVollOhneBekanntenText() throws Exception {
        for (long frei : new long[] {5000, 1L << 40, -1}) {
            DateiAblage echt = new DateiAblage(java.nio.file.Files.createTempDirectory("voll").toFile()); boolean[] voll = new boolean[1];
            Ablage a = (Ablage) java.lang.reflect.Proxy.newProxyInstance(Ablage.class.getClassLoader(), new Class<?>[] {Ablage.class}, (x, m, arg) -> {
                if (m.getName().equals("freierPlatz")) return frei;
                Object o; try { o = m.invoke(echt, arg); } catch (java.lang.reflect.InvocationTargetException e) { throw e.getCause(); }
                if (!voll[0] || !m.getName().equals("neu") || !((String) arg[0]).matches(".*/[0-9a-f-]{36}\\.fpt")) return o;
                ((OutputStream) o).close(); return new OutputStream() { @Override public void write(int b) throws IOException { throw new IOException("Es steht nicht genug Speicherplatz auf dem Datenträger zur Verfügung"); } };
            });
            try (TresorOrdner t = TresorOrdner.anlegen(a, "workflow-pdf-pro", "Erfundenes Kennwort 1")) {
                List<Map<String, Object>> aus = new Uebergaben(t).sendenAlle("familienakte", briefe(0, 3), (n, g) -> { voll[0] = n == 1; return true; });
                assertEquals("gfg", staende(aus)); assertEquals(frei == 5000 ? "TRESOR_SPEICHER_VOLL" : "TRESOR_NICHT_VERFUEGBAR", aus.get(1).get("grund"));
            }
            assertTrue("die Platte nennt ihren freien Platz", echt.freierPlatz() > 0); assertTrue(new UnterAblage(echt, "Eingang-Familienakte").freierPlatz() > 0); assertEquals("abgezogen", -1, new DateiAblage(new java.io.File("/gibt/es/nicht")).freierPlatz());
        }
    }
}
