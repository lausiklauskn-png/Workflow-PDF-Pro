import de.familyprojekt.tresor.*;
import java.io.*;
import java.net.*;
import java.nio.file.*;
import java.util.*;

/**
 * Die neue Fassung sendet Briefe und endet dabei an jeder schreibenden Stelle hart; danach liest das veröffentlichte Paket (1.0.36, eigener
 * Klassenlader) denselben Ordner auf der Platte. Aufruf: AlteLeserProbe <Klassen der alten Fassung> [ohneUmbenennen]
 */
public class AlteLeserProbe {
    static final class Tot extends Error { }
    /** Ab der n-ten schreibenden Stelle kommt nichts mehr auf der Platte an, auch kein Aufräumen. */
    static final class Abbruch implements Ablage {
        final Ablage a; final boolean umbenennen; int bis = -1; boolean tot;
        Abbruch(Ablage a, boolean umbenennen) { this.a = a; this.umbenennen = umbenennen; }
        void schritt() { if (tot) throw new Tot(); if (bis >= 0 && bis-- == 0) { tot = true; throw new Tot(); } }
        public List<String> liste(String o) throws IOException { return a.liste(o); }
        public boolean gibtEs(String p) throws IOException { return a.gibtEs(p); }
        public boolean istOrdner(String p) throws IOException { return a.istOrdner(p); }
        public void ordner(String p) throws IOException { if (!a.istOrdner(p)) { schritt(); a.ordner(p); } }
        public byte[] lesen(String p, int g) throws IOException { return a.lesen(p, g); }
        public Kanal kanal(String p) throws IOException { return a.kanal(p); }
        public long groesse(String p) throws IOException { return a.groesse(p); }
        public void loeschen(String p) throws IOException { schritt(); a.loeschen(p); schritt(); }
        public boolean umbenennen(String p, String n) throws IOException { if (!umbenennen) return false; schritt(); boolean r = a.umbenennen(p, n); schritt(); return r; }
        public OutputStream neu(String p) throws IOException {
            schritt(); OutputStream o = a.neu(p);
            return new OutputStream() {
                public void write(int b) throws IOException { write(new byte[] {(byte) b}, 0, 1); }
                public void write(byte[] b, int s, int n) throws IOException {
                    if (tot) throw new Tot();
                    boolean ende = bis >= 0 && bis-- == 0; o.write(b, s, ende ? n / 2 : n); if (ende) { tot = true; o.close(); throw new Tot(); }
                }
                public void close() throws IOException { o.close(); }
            };
        }
    }
    static void kopieren(Path von, Path nach) throws IOException { try (var s = Files.walk(von)) { for (Path p : (Iterable<Path>) s::iterator) { Path z = nach.resolve(von.relativize(p).toString()); if (Files.isDirectory(p)) Files.createDirectories(z); else Files.copy(p, z); } } }
    static void weg(Path p) throws IOException { try (var s = Files.walk(p)) { for (Path x : (Iterable<Path>) s.sorted(Comparator.reverseOrder())::iterator) Files.delete(x); } }

    /** Briefe lesen mit dem alten Paket: Kennungen in den Übergaben, oder der Fehlercode. */
    static String alt(ClassLoader c, Path ordner, String app, byte[] haupt) throws Exception {
        Class<?> ablage = c.loadClass("de.familyprojekt.tresor.Ablage"), t = c.loadClass("de.familyprojekt.tresor.TresorOrdner"), u = c.loadClass("de.familyprojekt.tresor.Uebergaben");
        Object d = c.loadClass("de.familyprojekt.tresor.DateiAblage").getConstructor(File.class).newInstance(ordner.toFile());
        try {
            Object tresor = t.getMethod("mitHauptschluessel", ablage, String.class, byte[].class).invoke(null, d, app, haupt), ueber = u.getConstructor(t).newInstance(tresor);
            TreeSet<String> ids = new TreeSet<>();
            for (Object m : (List<?>) u.getMethod("offen").invoke(ueber)) {
                Map<?, ?> v = (Map<?, ?>) ((Map<?, ?>) m).get("vertrag"); u.getMethod("lesen", String.class).invoke(ueber, ((Map<?, ?>) m).get("entryId")); ids.add((String) v.get("id"));
            }
            return String.join(",", ids);
        } catch (java.lang.reflect.InvocationTargetException e) { return e.getCause().getMessage(); }
    }
    /** Senden mit dem alten Paket. */
    static void altSenden(ClassLoader c, Path ordner, String app, byte[] haupt, String id) throws Exception {
        Class<?> ablage = c.loadClass("de.familyprojekt.tresor.Ablage"), t = c.loadClass("de.familyprojekt.tresor.TresorOrdner"), u = c.loadClass("de.familyprojekt.tresor.Uebergaben");
        Object d = c.loadClass("de.familyprojekt.tresor.DateiAblage").getConstructor(File.class).newInstance(ordner.toFile());
        try {
            Object ueber = u.getConstructor(t).newInstance(t.getMethod("mitHauptschluessel", ablage, String.class, byte[].class).invoke(null, d, app, haupt));
            u.getMethod("senden", String.class, String.class, String.class, String.class, String.class, String.class, InputStream.class).invoke(ueber, "workflow-pdf-pro", id, "alt-" + id, "", id + ".txt", "text/plain", new ByteArrayInputStream(new byte[70000]));
        } catch (java.lang.reflect.InvocationTargetException e) { throw new IOException(e.getCause().getMessage()); }
    }
    /** Quittieren (oder nachsehen, ob quittiert ist) mit dem alten Paket. */
    static Object altRufen(ClassLoader c, Path ordner, String app, byte[] haupt, String was, String a, String b) throws Exception {
        Class<?> ablage = c.loadClass("de.familyprojekt.tresor.Ablage"), t = c.loadClass("de.familyprojekt.tresor.TresorOrdner"), u = c.loadClass("de.familyprojekt.tresor.Uebergaben");
        Object d = c.loadClass("de.familyprojekt.tresor.DateiAblage").getConstructor(File.class).newInstance(ordner.toFile());
        try { return u.getMethod(was, String.class, String.class).invoke(u.getConstructor(t).newInstance(t.getMethod("mitHauptschluessel", ablage, String.class, byte[].class).invoke(null, d, app, haupt)), a, b); }
        catch (java.lang.reflect.InvocationTargetException e) { throw new IOException(e.getCause().getMessage()); }
    }
    /** Sammel-Senden und Quittungen zwischen alter und neuer Fassung, in beide Richtungen. */
    static int sammeln(ClassLoader c, Path vorlage, Path arbeit, byte[] haupt, boolean umbenennen) throws Exception {
        Path p = arbeit.resolve("sammel"); kopieren(vorlage, p); List<String> rot = new ArrayList<>(); Ablage a = new Abbruch(new DateiAblage(p.toFile()), umbenennen);
        try (TresorOrdner s = TresorOrdner.mitHauptschluessel(a, "familienakte", haupt); TresorOrdner e = TresorOrdner.mitHauptschluessel(a, "workflow-pdf-pro", haupt)) {
            List<Uebergaben.Brief> l = new ArrayList<>(); for (int i = 10; i < 70; i++) l.add(new Uebergaben.Brief("s" + i, "d" + i, "", i + ".txt", "text/plain", () -> new ByteArrayInputStream(new byte[100])));
            Uebergaben us = new Uebergaben(s), ue = new Uebergaben(e); List<Map<String, Object>> aus = us.sendenAlle("workflow-pdf-pro", l, null);
            if (alt(c, p, "workflow-pdf-pro", haupt).split(",").length != 60) rot.add("alte App liest: " + alt(c, p, "workflow-pdf-pro", haupt));
            String x = (String) aus.get(0).get("entryId"), y = (String) aus.get(1).get("entryId"), sum = (String) ue.beschreibung(x).get("sha256");
            ue.quittierenAlle(Arrays.asList(new Uebergaben.Quittung(x, sum, true)), null); altRufen(c, p, "workflow-pdf-pro", haupt, "quittieren", y, sum);
            if (!Boolean.TRUE.equals(altRufen(c, p, "familienakte", haupt, "bestaetigt", "workflow-pdf-pro", x))) rot.add("alte App erkennt die neue Quittung nicht");
            if (alt(c, p, "workflow-pdf-pro", haupt).split(",").length != 58) rot.add("alte App bietet Quittiertes wieder an");
            Map<String, Object> qy = us.quittung("workflow-pdf-pro", y); if (qy == null || qy.containsKey("schonDa")) rot.add("alte Quittung: " + qy);
            altRufen(c, p, "workflow-pdf-pro", haupt, "quittieren", x, sum); if (!Boolean.TRUE.equals(us.quittung("workflow-pdf-pro", x).get("schonDa"))) rot.add("alte App hat die neue Quittung geändert");
            altSenden(c, p, "bookledgerpro", haupt, "alt"); if (us.sendenAlle("workflow-pdf-pro", l, null).stream().anyMatch(m -> !"schon-da".equals(m.get("stand")))) rot.add("noch einmal senden");
        }
        System.out.println("  sammeln und quittieren mit der alten App: Fehler " + rot.size() + (rot.isEmpty() ? "" : " ROT " + rot)); return rot.size();
    }
    static String neu(Path ordner, byte[] haupt) throws IOException {
        try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new DateiAblage(ordner.toFile()), "workflow-pdf-pro", haupt)) {
            Uebergaben u = new Uebergaben(t); TreeSet<String> ids = new TreeSet<>();
            for (Map<String, Object> m : u.offen()) { u.lesen((String) m.get("entryId")); ids.add((String) ((Map<?, ?>) m.get("vertrag")).get("id")); }
            return String.join(",", ids);
        } catch (IOException e) { return e.getMessage(); }
    }
    /** Die alte App hat die Schlüsseldatei angelegt und steht still (Gerät schläft); die neue sendet, dann wacht die alte auf. */
    static int alteStehtStill(ClassLoader c, Path vorlage, Path arbeit, byte[] haupt, boolean umbenennen) throws Exception {
        Path p = arbeit.resolve("still"); kopieren(vorlage, p); List<String> rot = new ArrayList<>(), altRot = Collections.synchronizedList(new ArrayList<>());
        var steht = new java.util.concurrent.CountDownLatch(1); var weiter = new java.util.concurrent.CountDownLatch(1);
        Class<?> ablage = c.loadClass("de.familyprojekt.tresor.Ablage"), t = c.loadClass("de.familyprojekt.tresor.TresorOrdner"), u = c.loadClass("de.familyprojekt.tresor.Uebergaben");
        Object d = c.loadClass("de.familyprojekt.tresor.DateiAblage").getConstructor(File.class).newInstance(p.toFile());
        Object still = java.lang.reflect.Proxy.newProxyInstance(c, new Class<?>[] {ablage}, (x, m, a) -> {
            Object r; try { r = m.invoke(d, a); } catch (java.lang.reflect.InvocationTargetException e) { throw e.getCause(); }
            if (m.getName().equals("neu") && ((String) a[0]).contains("/fach-")) { steht.countDown(); weiter.await(); }
            return r;
        });
        Thread alte = new Thread(() -> { try {
            Object ueber = u.getConstructor(t).newInstance(t.getMethod("mitHauptschluessel", ablage, String.class, byte[].class).invoke(null, still, "bookledgerpro", haupt));
            u.getMethod("senden", String.class, String.class, String.class, String.class, String.class, String.class, InputStream.class).invoke(ueber, "workflow-pdf-pro", "alt", "alt-1", "", "alt.txt", "text/plain", new ByteArrayInputStream(new byte[70000]));
        } catch (Exception e) { altRot.add("alte App: " + (e.getCause() == null ? e : e.getCause()).getMessage()); } });
        alte.start(); steht.await();
        try (TresorOrdner n = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), umbenennen), "familienakte", haupt)) {
            n.heilenErlauben(); String kam = "gesendet"; try { senden(n, "neu"); } catch (IOException e) { kam = e.getMessage(); }
            if (!kam.equals("TRESOR_BESCHAEDIGT")) rot.add("neue App: " + kam);
            weiter.countDown(); alte.join(); rot.addAll(altRot);
            try { senden(n, "neu"); } catch (IOException e) { rot.add("neue App danach: " + e.getMessage()); }
        }
        String x = alt(c, p, "workflow-pdf-pro", haupt), y = neu(p, haupt); if (!x.equals("alt,neu") || !y.equals("alt,neu")) rot.add(x + " / " + y);
        System.out.println("  alte App steht still: Fehler " + rot.size() + (rot.isEmpty() ? "" : " ROT " + rot)); return rot.size();
    }
    /** Das Fach gibt es noch nicht: hartes Ende der neuen Fassung an jeder Stelle, dann beide Fassungen im selben Augenblick. */
    static int neuesFach(ClassLoader c, Path vorlage, Path arbeit, byte[] haupt, boolean umbenennen) throws Exception {
        int fehler = 0, stelle = 0, runden = Integer.getInteger("runden", 80), grenze = 0;
        for (; ; stelle++) {
            Path p = arbeit.resolve("f" + stelle); kopieren(vorlage, p); Abbruch a = new Abbruch(new DateiAblage(p.toFile()), umbenennen); boolean durch = false;
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(a, "familienakte", haupt)) { a.bis = stelle; senden(t, "neu"); durch = true; } catch (Tot hart) { }
            if (durch) break;
            String wo = "ROT neues Fach, Stelle " + stelle + ": ";
            // Benannte Grenze ohne Umbenennen: halbe Schlüsseldatei. Beide Apps melden den Fehler, keine rührt sie an.
            Path fs = p.resolve("Tresorordner/fach-eingang-workflowpdf.json");
            if (!umbenennen && Files.exists(fs) && !Files.readString(fs).endsWith("}")) {
                String vorher = Files.readString(fs), kam = "gesendet";
                try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), false), "familienakte", haupt)) { t.heilenErlauben(); senden(t, "neu"); } catch (IOException e) { kam = e.getMessage(); }
                if (!kam.equals("TRESOR_BESCHAEDIGT") || !Files.readString(fs).equals(vorher)) { fehler++; System.out.println(wo + "halber Schlüssel: " + kam); }
                grenze++; continue;
            }
            // Benannte Grenze ohne Umbenennen: der allererste Stand ist halb, es gibt keinen davor. Der Schlüssel des Fachs ist heil.
            File[] erste = p.resolve("Tresorordner/verzeichnis/eingang-workflowpdf/familienakte").toFile().listFiles();
            if (!umbenennen && erste != null && erste.length == 1 && neu(p, haupt).equals("TRESOR_BESCHAEDIGT")) { grenze++; continue; }
            if (umbenennen) { try { altSenden(c, p, "bookledgerpro", haupt, "alt"); } catch (IOException e) { fehler++; System.out.println(wo + "alte App " + e.getMessage()); } }
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), umbenennen), "familienakte", haupt)) { t.heilenErlauben(); senden(t, "neu"); } catch (IOException e) { fehler++; System.out.println(wo + "neue App " + e.getMessage()); }
            if (!umbenennen) { try { altSenden(c, p, "bookledgerpro", haupt, "alt"); } catch (IOException e) { fehler++; System.out.println(wo + "alte App danach " + e.getMessage()); } }
            String x = alt(c, p, "workflow-pdf-pro", haupt), y = neu(p, haupt); if (!x.equals("alt,neu") || !y.equals("alt,neu")) { fehler++; System.out.println(wo + x + " / " + y); }
        }
        for (int i = 0; i < runden; i++) {
            Path p = arbeit.resolve("z" + i); kopieren(vorlage, p); var los = new java.util.concurrent.CyclicBarrier(2); List<String> rot = Collections.synchronizedList(new ArrayList<>());
            Thread a = new Thread(() -> { try { los.await(); altSenden(c, p, "bookledgerpro", haupt, "alt"); } catch (Exception e) { rot.add("alt " + e.getMessage()); } });
            a.start(); los.await(); if (i % 2 == 1) Thread.sleep(0, (i % 16) * 60000);
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), umbenennen), "familienakte", haupt)) { t.heilenErlauben(); senden(t, "neu"); if (!t.hinweise().isEmpty()) rot.add("Meldung ohne Anlass"); } catch (IOException e) { rot.add("neu " + e.getMessage()); }
            a.join(); String x = alt(c, p, "workflow-pdf-pro", haupt), y = neu(p, haupt); if (!x.equals("alt,neu") || !y.equals("alt,neu")) rot.add(x + " / " + y);
            int schluessel = 0; for (String n : p.resolve("Tresorordner").toFile().list()) if (n.contains("fach-eingang-workflowpdf")) schluessel++; if (schluessel != 1) rot.add(schluessel + " Schlüsseldateien");
            if (!rot.isEmpty()) { fehler++; System.out.println("ROT zugleich, Runde " + i + ": " + rot); }
        }
        System.out.println("  neues Fach: " + stelle + " Abbruchstellen, " + runden + " Runden alt und neu zugleich, Fehler " + fehler);
        if (grenze > (umbenennen ? 0 : 4)) { fehler++; System.out.println("ROT: " + grenze + " Stellen an der benannten Grenze"); }
        return fehler + (stelle < 12 ? 1 : 0);
    }
    static void senden(TresorOrdner t, String id) throws IOException { new Uebergaben(t).senden("workflow-pdf-pro", id, "akte-" + id, "", id + ".txt", "text/plain", new ByteArrayInputStream(new byte[70000])); }

    public static void main(String[] x) throws Exception {
        boolean umbenennen = x.length < 2; int fehler = 0, stelle = 0, geheilt = 0;
        ClassLoader c = new URLClassLoader(new URL[] {Path.of(x[0]).toUri().toURL()}, ClassLoader.getPlatformClassLoader());
        Path vorlage = Files.createTempDirectory("tresor-alt"), arbeit = Files.createTempDirectory("tresor-alt-arbeit"); byte[] haupt;
        var warten = TresorOrdner.class.getDeclaredField("wartenMs"); warten.setAccessible(true); warten.setLong(null, 40);
        try (TresorOrdner t = TresorOrdner.anlegen(new DateiAblage(vorlage.toFile()), "familienakte", "Erfundenes Kennwort 1")) { haupt = t.hauptschluesselKopie(); Path leer = Files.createTempDirectory("tresor-alt-leer"); kopieren(vorlage, leer); fehler += neuesFach(c, leer, arbeit, haupt, umbenennen) + alteStehtStill(c, leer, arbeit, haupt, umbenennen) + sammeln(c, leer, arbeit, haupt, umbenennen); weg(leer); senden(t, "eins"); }
        for (; ; stelle++) {
            Path p = arbeit.resolve("s" + stelle); kopieren(vorlage, p); Abbruch a = new Abbruch(new DateiAblage(p.toFile()), umbenennen); boolean durch = false;
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(a, "familienakte", haupt)) { a.bis = stelle; senden(t, "zwei"); durch = true; } catch (Tot hart) { }
            if (durch) break;
            // Direkt nach dem Abbruch: mit Umbenennen liest die alte App sofort weiter.
            String gleich = alt(c, p, "workflow-pdf-pro", haupt);
            if (umbenennen ? !gleich.equals("eins") && !gleich.equals("eins,zwei") : !gleich.startsWith("eins") && !gleich.equals("TRESOR_BESCHAEDIGT")) { fehler++; System.out.println("ROT Stelle " + stelle + " sofort: " + gleich); }
            // Der Sender (neue Fassung) sendet noch einmal, danach liest die alte App alles.
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), umbenennen), "familienakte", haupt)) { t.heilenErlauben(); senden(t, "zwei"); senden(t, "drei"); if (!t.hinweise().isEmpty()) geheilt++; }
            catch (IOException e) { fehler++; System.out.println("ROT Stelle " + stelle + " senden: " + e.getMessage()); }
            String danach = alt(c, p, "workflow-pdf-pro", haupt);
            if (!danach.equals("drei,eins,zwei")) { fehler++; System.out.println("ROT Stelle " + stelle + " danach: " + danach); }
        }
        if (stelle < 8) { fehler++; System.out.println("ROT: nur " + stelle + " Stellen geprüft"); }
        if (umbenennen == geheilt > 0) { fehler++; System.out.println("ROT: geheilt an " + geheilt + " Stellen"); }
        weg(vorlage); weg(arbeit);
        System.out.println((umbenennen ? "mit Umbenennen: " : "ohne Umbenennen: ") + stelle + " Abbruchstellen, davon geheilt " + geheilt + ", Fehler " + fehler);
        System.exit(fehler == 0 ? 0 : 1);
    }
}
