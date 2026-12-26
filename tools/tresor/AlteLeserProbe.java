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
    static void senden(TresorOrdner t, String id) throws IOException { new Uebergaben(t).senden("workflow-pdf-pro", id, "akte-" + id, "", id + ".txt", "text/plain", new ByteArrayInputStream(new byte[70000])); }

    public static void main(String[] x) throws Exception {
        boolean umbenennen = x.length < 2; int fehler = 0, stelle = 0, geheilt = 0;
        ClassLoader c = new URLClassLoader(new URL[] {Path.of(x[0]).toUri().toURL()}, ClassLoader.getPlatformClassLoader());
        Path vorlage = Files.createTempDirectory("tresor-alt"), arbeit = Files.createTempDirectory("tresor-alt-arbeit"); byte[] haupt;
        try (TresorOrdner t = TresorOrdner.anlegen(new DateiAblage(vorlage.toFile()), "familienakte", "Erfundenes Kennwort 1")) { senden(t, "eins"); haupt = t.hauptschluesselKopie(); }
        for (; ; stelle++) {
            Path p = arbeit.resolve("s" + stelle); kopieren(vorlage, p); Abbruch a = new Abbruch(new DateiAblage(p.toFile()), umbenennen); boolean durch = false;
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(a, "familienakte", haupt)) { a.bis = stelle; senden(t, "zwei"); durch = true; } catch (Tot hart) { }
            if (durch) break;
            // Direkt nach dem Abbruch: mit Umbenennen liest die alte App sofort weiter.
            String gleich = alt(c, p, "workflow-pdf-pro", haupt);
            if (umbenennen ? !gleich.equals("eins") && !gleich.equals("eins,zwei") : !gleich.startsWith("eins") && !gleich.equals("TRESOR_BESCHAEDIGT")) { fehler++; System.out.println("ROT Stelle " + stelle + " sofort: " + gleich); }
            // Der Sender (neue Fassung) sendet noch einmal, danach liest die alte App alles.
            try (TresorOrdner t = TresorOrdner.mitHauptschluessel(new Abbruch(new DateiAblage(p.toFile()), umbenennen), "familienakte", haupt)) { t.heilenErlauben(); senden(t, "zwei"); senden(t, "drei"); if (!t.hinweiseAbholen().isEmpty()) geheilt++; }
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
