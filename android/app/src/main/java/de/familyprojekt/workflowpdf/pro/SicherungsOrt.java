package de.familyprojekt.workflowpdf.pro;

import de.familyprojekt.tresor.Ablage;
import java.io.*;
import java.nio.channels.Channels;
import java.security.MessageDigest;

/**
 * „Wohin sicherst du?“ (Klaus 2026-12-03, Plan „Ein Arbeitsplatz, zwei Fragen“): der Nutzer wählt nur den Speicher
 * (SSD, Festplatte, andere Karte), die App legt darin den festen Ordner {@link #ORDNER} an und legt jede Sicherung dort ab –
 * nie überschrieben, nach dem Schreiben neu gelesen und per SHA-256 verglichen. Reines Java über {@link Ablage}
 * (Android {@code SafAblage}, Probe {@code DateiAblage}).
 */
final class SicherungsOrt {
    private SicherungsOrt() { }
    static final String PREFS = "wpp-sicherung-v1";
    /** Fester Name des Backup-Ordners dieser App. Jede App hat ihren eigenen und liest nur ihr eigenes Backup. */
    static final String ORDNER = "Workflow PDF Pro Backup";
    static final String TRESOR_KOPF = "tresorordner.json";

    /** Der Ordner, in dem gesichert wird: der gewählte selbst, wenn er schon der Backup-Ordner ist, sonst {@link #ORDNER} darin. */
    static String ordnerPfad(String gewaehlterName) { return ORDNER.equals(gewaehlterName) ? "" : ORDNER; }

    /** Ein Pro-Tresor (oder ein Ordner darin, an seinem Kopf erkannt) ist kein Sicherungsort: eine Kopie gehört auf einen anderen Datenträger. */
    static boolean istTresor(Ablage gewaehlt) throws IOException { return gewaehlt.gibtEs(TRESOR_KOPF); }

    /** Datenträger einer Dokumentkennung von Androids Speicher-Anbieter („primary:…“, „1A2B-3C4D:…“); leer, wenn unbekannt. */
    static String datentraeger(String dokumentKennung) {
        if (dokumentKennung == null) return "";
        int i = dokumentKennung.indexOf(':');
        return i > 0 ? dokumentKennung.substring(0, i) : "";
    }
    /** Liegt die Sicherung auf demselben Datenträger wie der Arbeitsplatz? Unbekannt zählt nicht als gleich. */
    /** Datenträger-Kennungen (z. B. „0E59-8A6D“) aus einer Liste von Namen unter /storage, die in {@code bekannt} (JSON-Liste mit „id“) fehlen. */
    static java.util.List<String> weitereDatentraeger(String[] namen, org.json.JSONArray bekannt) {
        java.util.Set<String> da = new java.util.HashSet<>();
        for (int i = 0; bekannt != null && i < bekannt.length(); i++) { org.json.JSONObject o = bekannt.optJSONObject(i); if (o != null) da.add(o.optString("id").toUpperCase(java.util.Locale.ROOT)); }
        java.util.List<String> aus = new java.util.ArrayList<>();
        if (namen != null) for (String n : namen) if (n != null && n.matches("[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}") && da.add(n.toUpperCase(java.util.Locale.ROOT))) aus.add(n);
        java.util.Collections.sort(aus);
        return aus;
    }

    static boolean gleicherDatentraeger(String sicherung, String arbeitsplatz) {
        String a = datentraeger(sicherung), b = datentraeger(arbeitsplatz);
        return !a.isEmpty() && a.equals(b);
    }

    /** Freier Dateiname im Ordner: „Name.wfps“, sonst „Name (2).wfps“ … – vorhandenes wird nie überschrieben. */
    static String freierName(Ablage a, String ordner, String name) throws IOException {
        String basis = name, endung = "";
        int punkt = name.lastIndexOf('.');
        if (punkt > 0) { basis = name.substring(0, punkt); endung = name.substring(punkt); }
        for (int n = 1; n < 1000; n++) {
            String kandidat = n == 1 ? name : basis + " (" + n + ")" + endung;
            if (!a.gibtEs(pfad(ordner, kandidat))) return kandidat;
        }
        throw new IOException("SICHERUNG_NAME_BELEGT");
    }
    static String pfad(String ordner, String name) { return ordner.isEmpty() ? name : ordner + "/" + name; }

    /** Schreibt die fertige Sicherung in den Ordner, liest sie neu und vergleicht. Gibt den Dateinamen zurück. */
    static String speichern(Ablage a, String ordner, String name, File quelle) throws Exception {
        if (!ordner.isEmpty()) a.ordner(ordner);
        String frei = freierName(a, ordner, name), p = pfad(ordner, frei);
        byte[] soll;
        try (InputStream in = new FileInputStream(quelle); OutputStream out = a.neu(p)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] puffer = new byte[256 * 1024]; int n;
            while ((n = in.read(puffer)) != -1) if (n > 0) { d.update(puffer, 0, n); out.write(puffer, 0, n); }
            out.flush(); soll = d.digest();
        }
        Ablage.Kanal k = a.kanal(p);
        byte[] ist;
        try (InputStream in = Channels.newInputStream(k.kanal)) {
            MessageDigest d = MessageDigest.getInstance("SHA-256"); byte[] puffer = new byte[256 * 1024]; int n;
            while ((n = in.read(puffer)) != -1) if (n > 0) d.update(puffer, 0, n);
            ist = d.digest();
        }
        finally { k.besitzer.close(); }
        if (!MessageDigest.isEqual(soll, ist) || a.groesse(p) != quelle.length()) throw new IOException("SICHERUNG_UNBESTAETIGT");
        return frei;
    }
}
