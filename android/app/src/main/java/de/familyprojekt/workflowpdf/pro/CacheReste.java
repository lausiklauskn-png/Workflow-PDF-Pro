package de.familyprojekt.workflowpdf.pro;

import java.io.File;
import java.io.IOException;
import java.util.HashSet;
import java.util.Set;

/**
 * Lesbare Reste im App-Cache (WPP-B5 für HS-WPP, 23.12.2026). „workflow-exports“ trägt ganze PDFs fürs Teilen, Drucken und Speichern; nach dem Teilen liest die
 * andere App sie vielleicht noch, darum gehen sie erst nach einem Tag weg. „workflow-vault-pending“ trägt eine Datei nur, während sie in den Tresor
 * geschrieben wird; was dort nach einem Absturz liegt, braucht niemand mehr.
 */
final class CacheReste {
    static final long TAG = 24 * 60 * 60 * 1000L;
    /** Was gerade geschrieben wird, in jedem Teil dieser App. Nach einem Neustart leer: dann ist alles in dem Ordner ein Rest. */
    private static final Set<String> LEBT = new HashSet<>();
    private CacheReste() {}

    /** Neue Schreibdatei; angelegt und vermerkt in einem Zug, sonst könnte das Aufräumen dazwischenkommen. */
    static File schreibdatei(File ordner) throws IOException {
        synchronized (LEBT) { File f = File.createTempFile("record-", ".tmp", ordner); LEBT.add(f.getPath()); return f; }
    }
    static void weg(File f) { synchronized (LEBT) { f.delete(); LEBT.remove(f.getPath()); } }

    /** Alles, was kein laufendes Schreiben braucht. → Anzahl */
    static int schreibReste(File ordner) {
        int n = 0;
        synchronized (LEBT) { File[] da = ordner.listFiles(); if (da != null) for (File f : da) if (f.isFile() && !LEBT.contains(f.getPath()) && f.delete()) n++; }
        return n;
    }
    /** Übergaben, die älter als ein Tag sind; laufend = Kennungen, in die noch geschrieben wird. Eine verstellte Uhr (Datum weit voraus) zählt als alt. → Anzahl */
    static int uebergaben(File ordner, long jetzt, Set<String> laufend) {
        int n = 0; File[] da = ordner.listFiles(); if (da == null) return 0;
        for (File platz : da) {
            if (laufend.contains(platz.getName())) continue;
            File[] drin = platz.listFiles(); long neu = platz.lastModified();
            if (drin != null) for (File f : drin) neu = Math.max(neu, f.lastModified());
            if (Math.abs(jetzt - neu) <= TAG) continue;
            if (drin != null) for (File f : drin) f.delete();
            if (platz.delete()) n++;
        }
        return n;
    }
}
