package de.familyprojekt.tresor;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.TreeMap;
import org.junit.Test;
import static org.junit.Assert.*;

/**
 * Gemeinsamer Tresorordner mit gestelltem Ordner (java.io.File). Gegenproben aus dem Brief:
 * falsches Passwort ändert nichts · Ersatzschlüssel öffnet · fremdes Fach lesbar, nie gelöscht ·
 * Umzug eines vorhandenen Tresors lässt jede Datei byte-gleich.
 */
public final class TresorOrdnerTest {
    static final String PW = "richtig-langes-Passwort-Ä", PW2 = "noch-ein-anderes-Passwort";

    static File neuerOrdner() throws IOException { File d = Files.createTempDirectory("tresorordner").toFile(); d.deleteOnExit(); return d; }

    /** Jede Datei mit SHA-256 — der Fingerabdruck eines Ordners. */
    static Map<String, String> baum(File wurzel, String unter) throws Exception {
        Map<String, String> aus = new TreeMap<>();
        File start = unter.isEmpty() ? wurzel : new File(wurzel, unter);
        sammeln(start, unter, aus);
        return aus;
    }
    private static void sammeln(File f, String pfad, Map<String, String> aus) throws Exception {
        if (f.isDirectory()) {
            aus.put(pfad + "/", "ordner");
            String[] namen = f.list(); Arrays.sort(namen);
            for (String n : namen) sammeln(new File(f, n), pfad.isEmpty() ? n : pfad + "/" + n, aus);
        } else aus.put(pfad, VaultCrypto.hex(MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(f.toPath()))));
    }

    static String code(ThrowingRunnable r) {
        try { r.run(); return "kein Fehler"; } catch (IOException e) { return e.getMessage(); } catch (Exception e) { return e.toString(); }
    }
    @org.junit.Before public void kurzWarten() { TresorOrdner.wartenMs = 5; }
    @org.junit.After public void wieImBetrieb() { TresorOrdner.wartenMs = 400; }
    interface ThrowingRunnable { void run() throws Exception; }

    static byte[] alles(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream i = in) { byte[] b = new byte[7000]; int n; while ((n = i.read(b)) != -1) out.write(b, 0, n); }
        return out.toByteArray();
    }

    /** Ablage, die jedes Löschen mitschreibt. */
    static final class Mitschrift implements Ablage {
        final Ablage innen; final List<String> geloescht = new ArrayList<>();
        Mitschrift(Ablage innen) { this.innen = innen; }
        public List<String> liste(String o) throws IOException { return innen.liste(o); }
        public boolean gibtEs(String p) throws IOException { return innen.gibtEs(p); }
        public boolean istOrdner(String p) throws IOException { return innen.istOrdner(p); }
        public void ordner(String p) throws IOException { innen.ordner(p); }
        public byte[] lesen(String p, int g) throws IOException { return innen.lesen(p, g); }
        public OutputStream neu(String p) throws IOException { return innen.neu(p); }
        public Kanal kanal(String p) throws IOException { return innen.kanal(p); }
        public long groesse(String p) throws IOException { return innen.groesse(p); }
        public boolean umbenennen(String p, String n) throws IOException { return innen.umbenennen(p, n); }
        public void loeschen(String p) throws IOException { geloescht.add(p); innen.loeschen(p); }
    }

    /** Wie Private Brain Pro heute: Ordner „Private Brain“ mit eigenem Kopf und PBV1-Dateien. */
    static byte[] privateBrainNachstellen(File wurzel) throws Exception {
        byte[] daten = VaultCrypto.random(32);
        File pb = new File(wurzel, "Private Brain"); new File(pb, "Mails").mkdirs(); new File(pb, "Originale").mkdirs();
        Files.write(new File(pb, "tresor.json").toPath(), "{\"format\":\"private-brain-vault\",\"version\":1,\"id\":\"x\"}".getBytes(StandardCharsets.UTF_8));
        Random r = new Random(5);
        for (String name : new String[] {"Mails/3f2a", "Originale/9b1c", "Originale/77de"}) {
            byte[] plain = new byte[100_000 + r.nextInt(400_000)]; r.nextBytes(plain);
            try (VaultCrypto.Writer w = new VaultCrypto.Writer(new java.io.FileOutputStream(new File(pb, name)), daten, "pb|" + name, Long.MAX_VALUE)) { w.write(plain); }
        }
        return daten;
    }

    @Test public void neueFaecherV3UndFamilienakteOhneUmbauAlterTresore() throws Exception {
        // Klaus 2026-10-31: eigenes Fach für Private Brain V3, Fach und Eingang für die Familienakte.
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        try (TresorOrdner blp = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) { blp.fachAnlegen("bookledgerpro"); }
        try (TresorOrdner v3 = TresorOrdner.oeffnen(a, Fach.PRIVATE_BRAIN_V3_APP, PW)) {
            assertEquals(11, v3.faecher().size()); // seit 2026-11-14 mit „profile“, seit 2026-11-30 mit „eingang-private-akte“
            assertFalse(v3.fachBekannt("private-brain-v3"));
            v3.ablegen("private-brain-v3", null, "notiz.txt", "text/plain", 1L, new ByteArrayInputStream("V3".getBytes(StandardCharsets.UTF_8)), "Notiz");
            assertTrue(new File(d, "Private Brain V3").isDirectory());
            assertEquals("TRESOR_FACH_FREMD", code(() -> v3.ablegen("private-brain", null, "x", "text/plain", 0, new ByteArrayInputStream(new byte[1]), "")));
            assertEquals("TRESOR_FACH_FREMD", code(() -> v3.ablegen("familienakte", null, "x", "text/plain", 0, new ByteArrayInputStream(new byte[1]), "")));
            v3.ablegen("eingang-familienakte", null, "brief.pdf", "application/pdf", 2L, new ByteArrayInputStream("%PDF".getBytes(StandardCharsets.UTF_8)), "Brief");
        }
        try (TresorOrdner fa = TresorOrdner.oeffnen(a, Fach.FAMILIENAKTE_APP, PW)) {
            assertEquals(1, fa.verzeichnis("eingang-familienakte").size());
            assertEquals(1, fa.verzeichnis("private-brain-v3").size());
            fa.ablegen("familienakte", null, "akte.json", "application/json", 3L, new ByteArrayInputStream("{}".getBytes(StandardCharsets.UTF_8)), "");
        }
        try (TresorOrdner pb = TresorOrdner.oeffnen(a, Fach.PRIVATE_BRAIN_APP, PW)) {
            assertEquals(1, pb.verzeichnis("familienakte").size());
            assertEquals("TRESOR_FACH_FREMD", code(() -> pb.ablegen("private-brain-v3", null, "x", "text/plain", 0, new ByteArrayInputStream(new byte[1]), "")));
        }
        assertTrue(new File(d, "Eingang-Familienakte").isDirectory());
    }

    @Test public void privateBrainEingangUndGeleseneEmpfaengermarkenOhneFormatwechsel() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        String id; Eintrag eintrag;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) { id=t.id(); }
        Map<String,String> vorher = baum(d, "");
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.FAMILIENAKTE_APP, PW)) {
            assertEquals(1, TresorOrdner.VERSION);
            assertFalse(t.fachBekannt(Fach.EINGANG_PRIVATE_BRAIN.slug));
            assertEquals(vorher, baum(d, ""));
            assertEquals(Fach.PRIVATE_BRAIN_APP, Fach.EINGANG_PRIVATE_BRAIN.empfaenger);
            eintrag=t.ablegen(Fach.EINGANG_PRIVATE_BRAIN.slug, null, "erfundener-brief.txt", "text/plain", 0, new ByteArrayInputStream(new byte[]{3,7,9}), "");
            assertFalse(t.marken(Fach.EINGANG_PRIVATE_BRAIN.slug, Fach.PRIVATE_BRAIN_APP).contains(eintrag.id));
            // Eine eigene Marke ist keine Empfängerquittung.
            t.markeSetzen(Fach.EINGANG_PRIVATE_BRAIN.slug, eintrag.id);
            assertFalse(t.marken(Fach.EINGANG_PRIVATE_BRAIN.slug, Fach.PRIVATE_BRAIN_APP).contains(eintrag.id));
            assertEquals("TRESOR_APP_UNBEKANNT", code(() -> t.marken(Fach.EINGANG_PRIVATE_BRAIN.slug, "../fremd")));
        }
        Map<String,String> original = baum(d, Fach.EINGANG_PRIVATE_BRAIN.ordner);
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.PRIVATE_BRAIN_APP, PW)) {
            assertEquals(id,t.id());
            assertArrayEquals(new byte[]{3,7,9},alles(t.oeffnen(Fach.EINGANG_PRIVATE_BRAIN.slug,eintrag)));
            t.markeSetzen(Fach.EINGANG_PRIVATE_BRAIN.slug,eintrag.id);
            t.markeSetzen(Fach.EINGANG_PRIVATE_BRAIN.slug,eintrag.id);
        }
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.FAMILIENAKTE_APP, PW)) {
            assertTrue(t.marken(Fach.EINGANG_PRIVATE_BRAIN.slug,Fach.PRIVATE_BRAIN_APP).contains(eintrag.id));
            assertEquals(original,baum(d,Fach.EINGANG_PRIVATE_BRAIN.ordner));
        }
    }

    @Test public void ausgewählteUebergabenHinUndZurueckIdempotentUndErstNachQuittung() throws Exception {
        File d=neuerOrdner(); DateiAblage a=new DateiAblage(d);
        try(TresorOrdner t=TresorOrdner.anlegen(a,Fach.FAMILIENAKTE_APP,PW)) { }
        byte[] bytes="Erfundener Brief 71".getBytes(StandardCharsets.UTF_8);
        String[] ziele={Fach.WORKFLOW_PDF_APP,Fach.PRIVATE_BRAIN_APP,Fach.BOOKLEDGER_APP};
        for(String ziel:ziele) {
            String hinId, rueckId;
            try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.FAMILIENAKTE_APP,PW)) {
                Uebergaben u=new Uebergaben(t);
                Eintrag hin=u.senden(ziel,"hin-"+ziel,"beleg:71:original",null,"Brief.txt","text/plain",new ByteArrayInputStream(bytes)); hinId=hin.id;
                assertEquals(hinId,u.senden(ziel,"hin-"+ziel,"beleg:71:original",null,"Brief.txt","text/plain",new ByteArrayInputStream(bytes)).id);
                assertFalse(u.bestaetigt(ziel,hinId));
                assertEquals("TRESOR_UEBERGABE_KONFLIKT",code(() -> u.senden(ziel,"hin-"+ziel,"beleg:71:original",null,"Brief.txt","text/plain",new ByteArrayInputStream(new byte[]{7}))));
                assertEquals("TRESOR_UEBERGABE_ZIEL_UNBEKANNT",code(() -> u.senden(Fach.PRIVATE_BRAIN_V3_APP,"x","dok-71",null,"Brief.txt","text/plain",new ByteArrayInputStream(bytes))));
            }
            Map<String,String> original=baum(d,Uebergaben.eingang(ziel).ordner);
            try(TresorOrdner t=TresorOrdner.oeffnen(a,ziel,PW)) {
                Uebergaben u=new Uebergaben(t); assertEquals(1,u.offen().size());
                assertEquals(Fach.FAMILIENAKTE_APP,u.beschreibung(hinId).get("quelle"));
                assertArrayEquals(bytes,u.lesen(hinId));
                assertEquals("TRESOR_UEBERGABE_PRUEFSUMME",code(() -> u.quittieren(hinId,"0".repeat(64))));
                assertEquals(1,u.offen().size());
                // Hier steht stellvertretend die dauerhafte Transaktion des Zieladapters, noch kein Gerätetest.
                u.quittieren(hinId,(String)u.beschreibung(hinId).get("sha256")); assertEquals(0,u.offen().size());
                Eintrag rueck=u.senden(Fach.FAMILIENAKTE_APP,"rueck-"+ziel,"dok-71","hin-"+ziel,"Antwort.txt","text/plain",new ByteArrayInputStream(bytes)); rueckId=rueck.id;
                assertFalse(u.bestaetigt(Fach.FAMILIENAKTE_APP,rueckId));
            }
            assertEquals(original,baum(d,Uebergaben.eingang(ziel).ordner));
            try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.FAMILIENAKTE_APP,PW)) {
                Uebergaben u=new Uebergaben(t); assertTrue(u.bestaetigt(ziel,hinId));
                assertArrayEquals(bytes,u.lesen(rueckId));
                assertEquals("hin-"+ziel,u.beschreibung(rueckId).get("bezug"));
                u.quittieren(rueckId,(String)u.beschreibung(rueckId).get("sha256"));
                assertEquals(0,u.offen().size());
            }
            try(TresorOrdner t=TresorOrdner.oeffnen(a,ziel,PW)) { assertTrue(new Uebergaben(t).bestaetigt(Fach.FAMILIENAKTE_APP,rueckId)); }
        }
    }

    @Test public void uebergabeGroessenGrenzeUndUnpassendePruefsummeBleibenUnquittiert() throws Exception {
        File d=neuerOrdner(); DateiAblage a=new DateiAblage(d); String eintragId;
        try(TresorOrdner t=TresorOrdner.anlegen(a,Fach.FAMILIENAKTE_APP,PW)) {
            Uebergaben u=new Uebergaben(t);
            InputStream zuGross=new InputStream() {
                int rest=Uebergaben.MAX_BYTES+1;
                public int read() { return rest-- > 0 ? 0 : -1; }
                public int read(byte[] b,int off,int len) { if(rest==0)return -1; int n=Math.min(rest,len); java.util.Arrays.fill(b,off,off+n,(byte)0); rest-=n; return n; }
            };
            assertEquals("TRESOR_UEBERGABE_ZU_GROSS",code(() -> u.senden(Fach.PRIVATE_BRAIN_APP,"gross","dok",null,"Gross.pdf","application/pdf",zuGross)));
            assertEquals(0,t.verzeichnis(Fach.EINGANG_PRIVATE_BRAIN.slug).size());
            Eintrag e=u.senden(Fach.PRIVATE_BRAIN_APP,"klein","dok",null,"Brief.txt","text/plain",new ByteArrayInputStream(new byte[]{3,9}));eintragId=e.id;
            e.sha256="0".repeat(64);t.verzeichnisSchreiben(Fach.EINGANG_PRIVATE_BRAIN.slug,List.of(e));
        }
        try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.PRIVATE_BRAIN_APP,PW)) {
            Uebergaben u=new Uebergaben(t);
            assertEquals("TRESOR_UEBERGABE_PRUEFSUMME",code(() -> u.lesen(eintragId)));
            assertEquals("TRESOR_UEBERGABE_PRUEFSUMME",code(() -> u.quittieren(eintragId,"0".repeat(64))));
            assertFalse(t.marken(Fach.EINGANG_PRIVATE_BRAIN.slug).contains(eintragId));
        }
    }

    /** Datei-Organizer Pro gibt Dateien und Sortierung über die Eingangsfächer an Familienakte und Private Akte (Klaus 2026-11-30).
     * Er hat kein eigenes Fach und schreibt in kein fremdes; die Private Akte liest ihr eigenes Eingangsfach. */
    @Test public void dateiOrganizerGibtAnFamilienakteUndPrivateAkte() throws Exception {
        File d=neuerOrdner(); DateiAblage a=new DateiAblage(d);
        try(TresorOrdner t=TresorOrdner.anlegen(a,Fach.FAMILIENAKTE_APP,PW)) { }
        byte[] bytes="Erfundene Rechnung 30".getBytes(StandardCharsets.UTF_8);
        assertFalse(Fach.FAMILIENAKTE.darfSchreiben(Fach.DATEI_ORGANIZER_APP));
        assertTrue(Fach.EINGANG_FAMILIENAKTE.darfSchreiben(Fach.DATEI_ORGANIZER_APP));
        assertEquals(Fach.EINGANG_PRIVATE_AKTE,Uebergaben.eingang(Fach.PRIVATE_AKTE_APP));
        assertEquals("eingang-private-akte",Fach.nachSlug("eingang-private-akte").slug);
        String[] ziele={Fach.FAMILIENAKTE_APP,Fach.PRIVATE_AKTE_APP};
        String[] ids=new String[2];
        try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.DATEI_ORGANIZER_APP,PW)) {
            Uebergaben u=new Uebergaben(t);
            for(int i=0;i<2;i++) ids[i]=u.senden(ziele[i],"do-"+ziele[i],"organizer:rechnung-30",null,"Rechnung.txt","text/plain",new ByteArrayInputStream(bytes)).id;
            assertEquals("TRESOR_FACH_FREMD",code(() -> t.ablegen(Fach.FAMILIENAKTE.slug,null,"x.txt","text/plain",1L,new ByteArrayInputStream(new byte[]{1}),"x")));
        }
        for(int i=0;i<2;i++) try(TresorOrdner t=TresorOrdner.oeffnen(a,ziele[i],PW)) {
            Uebergaben u=new Uebergaben(t); assertEquals(1,u.offen().size());
            assertEquals(Fach.DATEI_ORGANIZER_APP,u.beschreibung(ids[i]).get("quelle"));
            assertArrayEquals(bytes,u.lesen(ids[i]));
        }
    }

    /** Fach „profile“ (Maske, 2026-11-14): gemeinsam, jede App schreibt ihre eigene Datei, alle lesen alle,
     * neueste gilt, alte Dateien bleiben liegen, gleicher Inhalt schreibt nichts Neues, Grenze 1 MiB. */
    @Test public void profileGemeinsamJeAppNeuesteGiltNichtsGeloescht() throws Exception {
        File d=neuerOrdner(); DateiAblage a=new DateiAblage(d);
        try(TresorOrdner t=TresorOrdner.anlegen(a,Fach.FAMILIENAKTE_APP,PW)) { assertTrue(new Profile(t).lesen().isEmpty()); }
        assertTrue(Fach.PROFILE.istGemeinsam()); assertFalse(Fach.FAMILIENAKTE.istGemeinsam()); assertFalse(Fach.EINGANG_FAMILIENAKTE.istGemeinsam());
        for (String app : Fach.APPS) assertTrue(Fach.PROFILE.darfSchreiben(app));
        assertFalse(Fach.PROFILE.darfSchreiben("fremde-app"));
        byte[] eins="{\"eintraege\":[1]}".getBytes(StandardCharsets.UTF_8), zwei="{\"eintraege\":[1,2]}".getBytes(StandardCharsets.UTF_8), pb="{\"pb\":1}".getBytes(StandardCharsets.UTF_8);
        String ersteId, pbNeu;
        try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.FAMILIENAKTE_APP,PW)) {
            Profile p=new Profile(t);
            Eintrag e1=p.schreiben(eins,1000); ersteId=e1.id;
            assertEquals(e1.id,p.schreiben(eins,2000).id);
            Eintrag e2=p.schreiben(zwei,1500);
            assertTrue(e2.datum>e1.datum);
            assertEquals(1,t.eigenesVerzeichnis(Fach.PROFILE.slug).size());
            assertEquals("TRESOR_PROFIL_GROESSE",code(() -> p.schreiben(new byte[Profile.MAX_BYTES+1],3000)));
            assertEquals("TRESOR_PROFIL_GROESSE",code(() -> p.schreiben(new byte[0],3000)));
        }
        assertTrue("alte Fassung bleibt liegen", new File(d,"Maske-Profile/"+Fach.FAMILIENAKTE_APP+"/"+ersteId+".fpt").isFile());
        Map<String,String> vorher=baum(d,"Maske-Profile/"+Fach.FAMILIENAKTE_APP);
        try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.PRIVATE_BRAIN_APP,PW)) {
            Profile p=new Profile(t);
            List<Profile.Stand> l=p.lesen(); assertEquals(1,l.size());
            assertEquals(Fach.FAMILIENAKTE_APP,l.get(0).schreiber); assertArrayEquals(zwei,l.get(0).daten());
            p.schreiben(pb,5000);
            l=p.lesen(); assertEquals(2,l.size());
            assertEquals("eigene zuerst",Fach.PRIVATE_BRAIN_APP,l.get(0).schreiber); assertArrayEquals(pb,l.get(0).daten());
            // Eine App, die ihr Verzeichnis nicht kürzt: trotzdem gilt die neueste Fassung.
            byte[] pb2="{\"pb\":2}".getBytes(StandardCharsets.UTF_8);
            pbNeu=t.ablegen(Fach.PROFILE.slug,Fach.PRIVATE_BRAIN_APP,Profile.NAME,Profile.ART,9000,new ByteArrayInputStream(pb2),Profile.VERTRAG).id;
            t.ablegen(Fach.PROFILE.slug,Fach.PRIVATE_BRAIN_APP,"notiz.txt","text/plain",9999,new ByteArrayInputStream(pb),"keine Profil-Datei");
            l=p.lesen(); assertEquals(2,l.size()); assertArrayEquals(pb2,l.get(0).daten()); assertEquals(9000,l.get(0).datum);
        }
        assertEquals("fremde Profil-Dateien unberührt",vorher,baum(d,"Maske-Profile/"+Fach.FAMILIENAKTE_APP));
        // Klartext steht nirgends im Ordner (verschlüsselt wie jedes Fach).
        for (File f : Files.walk(d.toPath()).map(java.nio.file.Path::toFile).filter(File::isFile).toArray(File[]::new))
            assertFalse(f.getPath(), new String(Files.readAllBytes(f.toPath()),StandardCharsets.ISO_8859_1).contains("eintraege"));
        // Beschädigte Datei einer App hält die andere nicht auf.
        File kaputt=new File(d,"Maske-Profile/"+Fach.PRIVATE_BRAIN_APP+"/"+pbNeu+".fpt");
        try(RandomAccessFile r=new RandomAccessFile(kaputt,"rw")) { r.seek(r.length()-3); int b=r.read(); r.seek(r.length()-3); r.write(b^1); }
        try(TresorOrdner t=TresorOrdner.oeffnen(a,Fach.FAMILIENAKTE_APP,PW)) {
            List<Profile.Stand> l=new Profile(t).lesen(); assertEquals(2,l.size());
            assertEquals(Fach.FAMILIENAKTE_APP,l.get(0).schreiber); assertNull(l.get(0).fehler); assertArrayEquals(zwei,l.get(0).daten());
            assertNotNull(l.get(1).fehler); assertNull(l.get(1).daten());
        }
    }

    @Test public void falschesPasswortAendertNichtsUndRichtigesOeffnet() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        byte[] haupt;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) { haupt = t.hauptschluesselKopie(); t.fachAnlegen("bookledgerpro"); }
        assertTrue(TresorOrdner.vorhanden(a));
        Map<String, String> vorher = baum(d, "");
        assertEquals("TRESOR_PASSWORT_FALSCH", code(() -> TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, "falsches-Passwort-123")));
        assertEquals("TRESOR_PASSWORT_FALSCH", code(() -> TresorOrdner.oeffnen(a, Fach.PRIVATE_BRAIN_APP, PW.toUpperCase())));
        assertEquals("ein falsches Passwort hat etwas geschrieben", vorher, baum(d, ""));
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.WORKFLOW_PDF_APP, PW)) { assertArrayEquals(haupt, t.hauptschluesselKopie()); }
        // Zerlegtes „Ä“ (A + Trema) öffnet denselben Ordner.
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, "richtig-langes-Passwort-A\u0308")) { assertArrayEquals(haupt, t.hauptschluesselKopie()); }
        assertEquals("TRESOR_DA", code(() -> TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)));
        assertEquals("TRESOR_PASSWORT_KURZ", code(() -> TresorOrdner.anlegen(new DateiAblage(neuerOrdner()), Fach.BOOKLEDGER_APP, "kurz")));
        assertEquals("TRESOR_APP_UNBEKANNT", code(() -> TresorOrdner.oeffnen(a, "fremde-app", PW)));
        // Gemerkter Schlüssel: nur der richtige öffnet.
        try (TresorOrdner t = TresorOrdner.mitHauptschluessel(a, Fach.BOOKLEDGER_APP, haupt)) { assertEquals(TresorOrdner.kennung(a), t.id()); }
        assertEquals("TRESOR_GESPERRT", code(() -> TresorOrdner.mitHauptschluessel(a, Fach.BOOKLEDGER_APP, VaultCrypto.random(32))));
        assertEquals(vorher, baum(d, ""));
    }

    @Test public void passwortAendernNimmtDemAltenDieMacht() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        byte[] haupt;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.PRIVATE_BRAIN_APP, PW)) { haupt = t.hauptschluesselKopie(); t.passwortAendern(PW2); }
        assertEquals("TRESOR_PASSWORT_FALSCH", code(() -> TresorOrdner.oeffnen(a, Fach.PRIVATE_BRAIN_APP, PW)));
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW2)) { assertArrayEquals(haupt, t.hauptschluesselKopie()); }
        long plaetze = a.liste("Tresorordner").stream().filter(n -> n.startsWith("kennwort-")).count();
        assertEquals(1, plaetze);
    }

    @Test public void ersatzschluesselOeffnetMitJeDreiVonFuenf() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        byte[] haupt; List<String> teile;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) {
            haupt = t.hauptschluesselKopie();
            List<String> alt = t.ersatzErstellen(5, 3);
            teile = t.ersatzErstellen(5, 3);
            assertEquals(5, teile.size());
            for (String s : teile) assertTrue(s.startsWith("FPT1-"));
            assertEquals(true, t.ersatzInfo().get("vorhanden"));
            // Der alte Satz ist ersetzt.
            assertEquals("TRESOR_ERSATZ_UNBEKANNT", code(() -> TresorOrdner.wiederherstellen(a, Fach.BOOKLEDGER_APP, alt.subList(0, 3), PW2)));
        }
        assertEquals("TRESOR_ERSATZ_INCOMPLETE", code(() -> TresorOrdner.wiederherstellen(a, Fach.BOOKLEDGER_APP, teile.subList(0, 2), PW2)));
        Map<String, String> vorher = baum(d, "");
        String falsch = teile.get(0).substring(0, 12) + (teile.get(0).charAt(12) == 'A' ? 'B' : 'A') + teile.get(0).substring(13);
        assertEquals("TRESOR_ERSATZ_TYPO", code(() -> TresorOrdner.wiederherstellen(a, Fach.BOOKLEDGER_APP, Arrays.asList(falsch, teile.get(1), teile.get(2)), PW2)));
        assertEquals(vorher, baum(d, ""));
        int kombis = 0;
        for (int x = 0; x < 5; x++) for (int y = x + 1; y < 5; y++) for (int z = y + 1; z < 5; z++) {
            if (kombis++ % 3 != 0) continue; // jede dritte Kombination (PBKDF2 kostet), darunter 0-1-2 und 2-3-4
            String neu = "Neues-Passwort-Nr-" + kombis;
            try (TresorOrdner t = TresorOrdner.wiederherstellen(a, Fach.PRIVATE_BRAIN_APP, Arrays.asList(teile.get(z), teile.get(x).toLowerCase().replace('-', ' '), teile.get(y)), neu)) {
                assertArrayEquals(haupt, t.hauptschluesselKopie());
            }
            try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, neu)) { assertArrayEquals(haupt, t.hauptschluesselKopie()); }
        }
        assertEquals("TRESOR_PASSWORT_FALSCH", code(() -> TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)));
        // Teile eines anderen Tresorordners öffnen diesen nicht.
        DateiAblage b = new DateiAblage(neuerOrdner());
        List<String> fremd;
        try (TresorOrdner t = TresorOrdner.anlegen(b, Fach.BOOKLEDGER_APP, PW)) { fremd = t.ersatzErstellen(5, 3); }
        assertEquals("TRESOR_ERSATZ_UNBEKANNT", code(() -> TresorOrdner.wiederherstellen(a, Fach.BOOKLEDGER_APP, fremd.subList(0, 3), PW2)));
    }

    @Test public void umzugEinesVorhandenenTresorsLaesstJedeDateiByteGleich() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        byte[] pbSchluessel = privateBrainNachstellen(d);
        Map<String, String> vorher = baum(d, "Private Brain");
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.PRIVATE_BRAIN_APP, PW)) {
            t.fachEinziehen("private-brain", pbSchluessel);
            t.fachEinziehen("private-brain", pbSchluessel); // zweimal ist kein Fehler
            assertEquals("TRESOR_FACH_BELEGT", code(() -> t.fachEinziehen("private-brain", VaultCrypto.random(32))));
            assertEquals("TRESOR_FACH_FREMD", code(() -> t.fachEinziehen("bookledgerpro", VaultCrypto.random(32))));
        }
        assertEquals("Umzug hat eine Datei im Fach verändert", vorher, baum(d, "Private Brain"));
        // Eine andere App liest mit demselben Passwort den Schlüssel des Fachs und damit dessen Dateien.
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)) {
            byte[] k = t.fachSchluessel("private-brain");
            assertArrayEquals(pbSchluessel, k);
            try (VaultCrypto.Reader r = new VaultCrypto.Reader(new RandomAccessFile(new File(d, "Private Brain/Originale/9b1c"), "r").getChannel(), null, k, "pb|Originale/9b1c")) {
                assertTrue(r.size() > 100_000);
            }
            assertEquals("TRESOR_FACH_FREMD", code(() -> t.fachEinziehen("private-brain", pbSchluessel)));
        }
        assertEquals(vorher, baum(d, "Private Brain"));
    }

    @Test public void fremdesFachLesbarAberNieGeloeschtUndNieBeschrieben() throws Exception {
        File d = neuerOrdner();
        Mitschrift a = new Mitschrift(new DateiAblage(d));
        byte[] pbSchluessel = privateBrainNachstellen(d);
        try (TresorOrdner pb = TresorOrdner.anlegen(a, Fach.PRIVATE_BRAIN_APP, PW)) {
            pb.fachEinziehen("private-brain", pbSchluessel);
            Eintrag e = new Eintrag();
            e.id = "mail-3f2a"; e.name = "Rechnung März.eml"; e.art = "message/rfc822"; e.datum = 1_761_000_000_000L; e.groesse = 12345;
            e.auszug = "Rechnung Nr. 4711 über 119,00 EUR"; e.verweis = "Mails/3f2a"; e.schreiber = Fach.PRIVATE_BRAIN_APP; e.verschluesselung = "app";
            pb.verzeichnisSchreiben("private-brain", Arrays.asList(e));
            pb.ablegen("eingang-bookledgerpro", null, "Rechnung März.pdf", "application/pdf", 1_761_000_000_000L,
                new ByteArrayInputStream("%PDF-1.4 Rechnung".getBytes(StandardCharsets.UTF_8)), "Rechnung Nr. 4711");
        }
        Map<String, String> pbVorher = baum(d, "Private Brain");
        Map<String, String> eingangVorher = baum(d, "Eingang-BookLedgerPro");
        try (TresorOrdner blp = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)) {
            // Lesen: Verzeichnis des fremden Fachs und des Eingangs.
            List<Eintrag> pbListe = blp.verzeichnis("private-brain");
            assertEquals(1, pbListe.size());
            assertEquals("Rechnung März.eml", pbListe.get(0).name);
            assertEquals("TRESOR_NUR_IN_DER_APP", code(() -> blp.oeffnen("private-brain", pbListe.get(0))));
            List<Eintrag> eingang = blp.verzeichnis("eingang-bookledgerpro");
            assertEquals(1, eingang.size());
            assertEquals("%PDF-1.4 Rechnung", new String(alles(blp.oeffnen("eingang-bookledgerpro", eingang.get(0))), StandardCharsets.UTF_8));
            // Übernehmen: Marke, die Datei bleibt.
            blp.markeSetzen("eingang-bookledgerpro", eingang.get(0).id);
            blp.markeSetzen("eingang-bookledgerpro", eingang.get(0).id);
            assertTrue(blp.marken("eingang-bookledgerpro").contains(eingang.get(0).id));
            // Schreiben ins fremde Fach ist gesperrt.
            assertEquals("TRESOR_FACH_FREMD", code(() -> blp.verzeichnisSchreiben("private-brain", new ArrayList<>())));
            assertEquals("TRESOR_FACH_FREMD", code(() -> blp.ablegen("private-brain", null, "x", "text/plain", 0, new ByteArrayInputStream(new byte[1]), "")));
            assertEquals("TRESOR_FACH_FREMD", code(() -> blp.fachAnlegen("workflow-pdf-pro")));
            // Eigenes Fach: viele Stände, Passwort- und Ersatzwechsel — alles erlaubt.
            for (int i = 0; i < 6; i++) blp.ablegen("bookledgerpro", "Sicherung", "sicherung-" + i + ".blpr", "application/octet-stream", i, new ByteArrayInputStream(new byte[1000 * i]), "");
            blp.ersatzErstellen(5, 3); blp.ersatzErstellen(5, 3);
            blp.passwortAendern(PW2);
            assertEquals(6, blp.verzeichnis("bookledgerpro").size());
            assertEquals(1, blp.verzeichnis("eingang-bookledgerpro").size());
        }
        assertEquals("fremdes Fach verändert", pbVorher, baum(d, "Private Brain"));
        assertEquals("Eingang verändert", eingangVorher, baum(d, "Eingang-BookLedgerPro"));
        assertFalse(a.geloescht.isEmpty());
        for (String p : a.geloescht) {
            assertTrue("gelöscht außerhalb der Verwaltung: " + p, p.startsWith("Tresorordner/"));
            assertFalse("fremden Stand gelöscht: " + p, p.startsWith("Tresorordner/verzeichnis/") && !p.contains("/" + Fach.BOOKLEDGER_APP + "/"));
        }
        // Ältere eigene Stände über drei sind weg, drei bleiben.
        assertEquals(TresorOrdner.BEHALTENE_STAENDE, new DateiAblage(d).liste("Tresorordner/verzeichnis/bookledgerpro/bookledgerpro").size());
    }

    @Test public void uebergabefachSammeltMehrereSchreiber() throws Exception {
        DateiAblage a = new DateiAblage(neuerOrdner());
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.PRIVATE_BRAIN_APP, PW)) {
            t.ablegen("eingang-bookledgerpro", "Mails", "a.eml", "message/rfc822", 1, new ByteArrayInputStream(new byte[] {1}), "von PB");
        }
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.WORKFLOW_PDF_APP, PW)) {
            t.ablegen("eingang-bookledgerpro", null, "scan.pdf", "application/pdf", 2, new ByteArrayInputStream(new byte[] {2, 2}), "von WFP");
        }
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)) {
            List<Eintrag> l = t.verzeichnis("eingang-bookledgerpro");
            assertEquals(2, l.size());
            for (Eintrag e : l) assertArrayEquals(e.schreiber.equals(Fach.PRIVATE_BRAIN_APP) ? new byte[] {1} : new byte[] {2, 2}, alles(t.oeffnen("eingang-bookledgerpro", e)));
            assertTrue(t.eigenesVerzeichnis("eingang-bookledgerpro").isEmpty());
        }
    }

    @Test public void manipulationenWerdenErkannt() throws Exception {
        File d = neuerOrdner(); DateiAblage a = new DateiAblage(d);
        Eintrag e;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) {
            byte[] inhalt = new byte[600_000]; new Random(1).nextBytes(inhalt);
            e = t.ablegen("bookledgerpro", "Belege", "beleg.pdf", "application/pdf", 3, new ByteArrayInputStream(inhalt), "Beleg");
            assertArrayEquals(inhalt, alles(t.oeffnen("bookledgerpro", e)));
            assertEquals(TresorOrdner.sha256(new ByteArrayInputStream(inhalt)), e.sha256);
            t.ablegen("bookledgerpro", "Belege", "zweiter.pdf", "application/pdf", 4, new ByteArrayInputStream(new byte[10]), "");
        }
        // Ein Bit in der Belegdatei.
        File beleg = new File(d, "BookLedgerPro/" + e.verweis);
        try (RandomAccessFile f = new RandomAccessFile(beleg, "rw")) { f.seek(VaultCrypto.HEADER + 300_000); int b = f.read(); f.seek(VaultCrypto.HEADER + 300_000); f.write(b ^ 4); }
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)) {
            assertEquals("TRESOR_BESCHAEDIGT", code(() -> alles(t.oeffnen("bookledgerpro", e))));
            // Ein Eintrag, der auf eine andere Datei zeigt, öffnet sie nicht unter falschem Namen.
            Eintrag umgebogen = Eintrag.ausMap(e.alsMap());
            umgebogen.id = t.verzeichnis("bookledgerpro").get(1).id;
            assertEquals("TRESOR_EINTRAG_UNGUELTIG", code(() -> t.oeffnen("bookledgerpro", umgebogen)));
        }
        // Älterer Stand des Verzeichnisses unter neuer Nummer (Zurückspielen) wird erkannt.
        File ordner = new File(d, "Tresorordner/verzeichnis/bookledgerpro/bookledgerpro");
        String[] staende = ordner.list(); Arrays.sort(staende);
        String aeltester = staende[0], neuester = staende[staende.length - 1];
        Files.copy(new File(ordner, aeltester).toPath(), new File(ordner, "v-00000000000000000099-" + neuester.substring(23)).toPath());
        try (TresorOrdner t = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)) {
            assertEquals("TRESOR_BESCHAEDIGT", code(() -> t.verzeichnis("bookledgerpro")));
        }
        // Kopf mit fremdem Prüfwert: das Passwort öffnet nicht still einen anderen Schlüssel.
        File kopf = new File(d, TresorOrdner.KOPF);
        String k = new String(Files.readAllBytes(kopf.toPath()), StandardCharsets.UTF_8);
        String pruefung = (String) Json.objekt(k).get("pruefung");
        Files.write(kopf.toPath(), k.replace(pruefung, VaultCrypto.hex(VaultCrypto.random(32))).getBytes(StandardCharsets.UTF_8));
        assertEquals("TRESOR_BESCHAEDIGT", code(() -> TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, PW)));
    }

    @Test public void jsonRundlaufUndKaputtes() throws Exception {
        String s = Json.schreiben(Json.objekt("{\"a\":\"ä\\n\\\"x\\u0001\",\"b\":-12,\"c\":[true,false,null,{}],\"d\":{\"e\":[]}}"));
        assertEquals("{\"a\":\"ä\\n\\\"x\\u0001\",\"b\":-12,\"c\":[true,false,null,{}],\"d\":{\"e\":[]}}", s);
        for (String kaputt : new String[] {"", "{", "{\"a\":1,}", "{\"a\":1}x", "{\"a\":1.5}", "{\"a\":1,\"a\":2}", "[1 2]", "\"\\q\""})
            assertEquals(kaputt, "TRESOR_BESCHAEDIGT", code(() -> Json.lesen(kaputt)));
    }

    @Test public void ersatzteileDerAppTresoreWerdenNichtAngenommen() throws Exception {
        List<Ersatzschluessel.Share> s = Ersatzschluessel.split(VaultCrypto.random(32), new byte[] {1, 2, 3, 4}, 5, 3);
        String fpt = Ersatzschluessel.encode(s.get(0));
        assertEquals("TRESOR_ERSATZ_TYPO", code(() -> Ersatzschluessel.decode("WFP1" + fpt.substring(4))));
    }

    /** Ort ändern (Klaus 2026-10-31, Antwort 3): kopieren → prüfen; alter Ort bleibt byte-gleich, neuer Ort öffnet mit demselben Passwort. */
    @Test public void ortAendernKopiertPruefendUndLaesstDenAltenOrt() throws Exception {
        File alt = neuerOrdner(), neu = neuerOrdner(); DateiAblage a = new DateiAblage(alt), n = new DateiAblage(neu);
        String id;
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) {
            id = t.id(); t.fachAnlegen("bookledgerpro");
            t.ablegen("bookledgerpro", "Belege", "a.pdf", "application/pdf", 1, new ByteArrayInputStream(new byte[] {1, 2, 3}), "Beleg");
        }
        Map<String, String> vorher = baum(alt, "");
        Umzug.Bericht b = Umzug.kopieren(a, n, null);
        assertEquals(id, b.id); assertEquals(b.dateien, b.kopiert); assertTrue(b.dateien >= 3);
        assertEquals(vorher, baum(alt, ""));
        assertEquals(vorher, baum(neu, ""));
        try (TresorOrdner t = TresorOrdner.oeffnen(n, Fach.BOOKLEDGER_APP, PW)) { assertEquals(1, t.verzeichnis("bookledgerpro").size()); }
        // Fortsetzen: ein zweiter Lauf findet alles byte-gleich vor und kopiert nichts.
        assertEquals(0, Umzug.kopieren(a, n, null).kopiert);
        // Vermerk am alten Ort: neue Datei unter Tresorordner/, sonst nichts geändert; danach kein zweiter Umzug von dort.
        Umzug.vermerken(a, id, "Neuer Ort", 5);
        Map<String, String> danach = baum(alt, ""); danach.remove(Umzug.VERMERK);
        assertEquals(vorher, danach);
        assertEquals(id, Umzug.vermerk(a).get("id"));
        assertNull(Umzug.vermerk(n));
        assertEquals("TRESOR_UMZUG_SCHON_UMGEZOGEN", code(() -> Umzug.kopieren(a, new DateiAblage(neuerOrdner()), null)));
    }

    /** Am neuen Ort wird nie überschrieben; ein fremder Tresorordner dort bricht ab, bevor etwas geschrieben wird. */
    @Test public void ortAendernUeberschreibtNieUndNimmtKeinenFremdenTresor() throws Exception {
        File alt = neuerOrdner(); DateiAblage a = new DateiAblage(alt);
        try (TresorOrdner t = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, PW)) { t.fachAnlegen("bookledgerpro"); }
        File konflikt = neuerOrdner(); DateiAblage k = new DateiAblage(konflikt);
        String erste = Umzug.dateien(a).get(0);
        try (OutputStream o = k.neu(erste)) { o.write(new byte[] {9, 9}); }
        assertEquals("TRESOR_UMZUG_KONFLIKT", code(() -> Umzug.kopieren(a, k, null)));
        assertArrayEquals(new byte[] {9, 9}, k.lesen(erste, 10));
        assertFalse(k.gibtEs(TresorOrdner.KOPF));
        File fremd = neuerOrdner(); DateiAblage f = new DateiAblage(fremd);
        try (TresorOrdner t = TresorOrdner.anlegen(f, Fach.BOOKLEDGER_APP, PW2)) { t.fachAnlegen("bookledgerpro"); }
        Map<String, String> fremdVorher = baum(fremd, "");
        assertEquals("TRESOR_UMZUG_FREMDER_TRESOR", code(() -> Umzug.kopieren(a, f, null)));
        assertEquals(fremdVorher, baum(fremd, ""));
        // Abbruch vor der ersten Datei: am neuen Ort entsteht nichts, schon gar kein Kopf.
        File leer = neuerOrdner(); DateiAblage l = new DateiAblage(leer);
        assertEquals("TRESOR_UMZUG_ABGEBROCHEN", code(() -> Umzug.kopieren(a, l, (i, nn) -> true)));
        assertFalse(l.gibtEs(TresorOrdner.KOPF));
        // Der Kopf kommt zuletzt.
        List<String> liste = Umzug.dateien(a);
        assertEquals(TresorOrdner.KOPF, liste.get(liste.size() - 1));
    }
}
