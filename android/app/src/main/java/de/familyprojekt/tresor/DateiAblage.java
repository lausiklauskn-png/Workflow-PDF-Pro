package de.familyprojekt.tresor;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Ablage über java.io.File: Proben auf der JVM und die Windows-Java-Engine. */
public final class DateiAblage implements Ablage {
    private final File wurzel;

    public DateiAblage(File wurzel) { this.wurzel = wurzel; }

    static String pruefen(String pfad) throws IOException {
        if (pfad == null) throw new IOException("TRESOR_PFAD");
        if (pfad.isEmpty()) return pfad;
        for (String teil : pfad.split("/", -1))
            if (teil.isEmpty() || teil.equals(".") || teil.equals("..") || teil.indexOf('\\') >= 0 || teil.indexOf(':') >= 0) throw new IOException("TRESOR_PFAD");
        return pfad;
    }

    private File datei(String pfad) throws IOException {
        pruefen(pfad);
        return pfad.isEmpty() ? wurzel : new File(wurzel, pfad.replace('/', File.separatorChar));
    }

    @Override public List<String> liste(String ordner) throws IOException {
        File f = datei(ordner);
        String[] namen = f.list();
        if (namen == null) {
            if (!f.isDirectory()) return new ArrayList<>();
            namen = f.list(); // eine andere App hat ihn vielleicht eben erst angelegt
            if (namen == null) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR"); // unlesbar ist nie leer
        }
        Arrays.sort(namen);
        return new ArrayList<>(Arrays.asList(namen));
    }
    @Override public boolean gibtEs(String pfad) throws IOException { return datei(pfad).exists(); }
    @Override public boolean istOrdner(String pfad) throws IOException { return datei(pfad).isDirectory(); }
    @Override public void ordner(String pfad) throws IOException {
        File f = datei(pfad);
        if (!f.isDirectory() && !f.mkdirs() && !f.isDirectory()) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
    }
    @Override public byte[] lesen(String pfad, int grenze) throws IOException {
        try (InputStream in = new FileInputStream(datei(pfad)); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] puffer = new byte[8192]; int n;
            while ((n = in.read(puffer)) != -1) { if (out.size() + n > grenze) throw new IOException("TRESOR_BESCHAEDIGT"); out.write(puffer, 0, n); }
            return out.toByteArray();
        }
    }
    @Override public OutputStream neu(String pfad) throws IOException {
        File f = datei(pfad);
        if (pfad.isEmpty()) throw new IOException("TRESOR_PFAD");
        File eltern = f.getParentFile();
        if (eltern != null && !eltern.isDirectory() && !eltern.mkdirs()) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
        if (!f.createNewFile()) throw new IOException("TRESOR_DATEI_DA");
        return new FileOutputStream(f);
    }
    @Override public Kanal kanal(String pfad) throws IOException {
        FileInputStream in = new FileInputStream(datei(pfad));
        return new Kanal(in.getChannel(), in);
    }
    @Override public long groesse(String pfad) throws IOException { return datei(pfad).length(); }
    /** Nicht am Text der Fehlermeldung hängen: Unter Windows kommt er in der Sprache des Systems. */
    @Override public long freierPlatz() { return wurzel.isDirectory() ? wurzel.getUsableSpace() : -1; }
    @Override public boolean umbenennen(String pfad, String neuerName) throws IOException {
        File von = datei(pfad);
        if (pfad.isEmpty() || neuerName.isEmpty() || neuerName.indexOf('/') >= 0) throw new IOException("TRESOR_PFAD");
        File nach = new File(von.getParentFile(), pruefen(neuerName));
        if (!von.isFile()) throw new IOException("TRESOR_DATEI_FEHLT");
        if (nach.exists()) throw new IOException("TRESOR_DATEI_DA");
        // Unter Windows hält z. B. ein Virenscanner die neue Datei kurz fest: ein paar Mal versuchen, dann „kann nicht“ melden.
        for (int i = 0; ; i++) {
            try { return Platte.umbenennen(von, nach); }
            catch (LinkageError zuAlt) { return false; } // Android vor 8.0 kennt java.nio.file nicht: „kann nicht“
            catch (IOException e) {
                if ("TRESOR_DATEI_DA".equals(e.getMessage())) throw e;
                if (!von.isFile()) { if (nach.isFile()) return true; throw e; }
                if (nach.isFile()) throw e; // beide Namen da: der Aufrufer sieht nach
                if (i >= 4) return false;
                try { Thread.sleep(50); } catch (InterruptedException x) { Thread.currentThread().interrupt(); return false; }
            }
        }
    }
    @Override public void loeschen(String pfad) throws IOException {
        File f = datei(pfad);
        if (f.exists() && !f.delete()) throw new IOException("TRESOR_ORDNER_NICHT_ERREICHBAR");
    }

    /**
     * Einzige Stelle mit java.nio.file (Android erst ab API 26), eigene Klasse: Geladen wird sie erst beim Umbenennen auf der Platte, also nur
     * in den JVM-Proben und in der Windows-Engine. Android benennt über {@code SafAblage} um. Nicht durch {@code File.renameTo} ersetzen:
     * Das überschreibt unter Linux ein vorhandenes Ziel, z. B. den Fach-Schlüssel einer anderen App.
     */
    @SuppressWarnings("NewApi")
    private static final class Platte {
        static boolean umbenennen(File von, File nach) throws IOException {
            try {
                // Nie ersetzen, auch nicht im selben Augenblick: Windows verweigert das von sich aus, sonst erst ein zweiter Name, dann der alte weg.
                if (File.separatorChar == '\\') java.nio.file.Files.move(von.toPath(), nach.toPath());
                else { java.nio.file.Files.createLink(nach.toPath(), von.toPath()); java.nio.file.Files.delete(von.toPath()); }
                return true;
            } catch (UnsupportedOperationException kannNicht) { return false; }
            catch (java.nio.file.FileAlreadyExistsException e) { throw new IOException("TRESOR_DATEI_DA"); }
        }
    }
}
