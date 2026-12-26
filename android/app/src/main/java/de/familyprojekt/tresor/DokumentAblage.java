package de.familyprojekt.tresor;

import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Ablage über einen Speicher, der Dateien nur über Kennungen kennt (Androids SAF, {@link SafAblage}). Reines Java, damit die
 * Regeln auf der JVM geprüft werden können; der Speicher selbst steckt hinter {@link Speicher}.
 *
 * Einen Namen findet so ein Speicher nur, indem er den ganzen Ordner auflistet. Bei über tausend Übergaben kostet das jedes
 * Mal spürbar Zeit. Darum merkt sich die Ablage für die Dauer EINES Vorgangs ({@link #vorgang()}), was sie aufgelistet hat:
 * - Ein gemerkter Treffer gilt nur, wenn eine Abfrage nach genau diesem Dokument Name, Art und Ordner bestätigt. Sonst wird
 *   einmal frisch aufgelistet. Eine fremd gelöschte, umbenannte, verschobene oder ersetzte Datei liefert so nie die falsche.
 *   Kann der Speicher den Ordner nicht nennen, gilt nichts Gemerktes: dann ist es langsamer, aber nie falsch.
 * - Ein Fehltreffer wird immer frisch nachgesehen: andere Apps schreiben in dieselben Ordner.
 * - Eigenes Anlegen und Löschen wird mitgeführt. Nach dem Anlegen wird nur das eine Dokument nach seinem Namen gefragt.
 * Kennungen von Ordnern bleiben über Vorgänge hinweg gemerkt (auch die beim Auflisten gesehenen Unterordner), werden aber je
 * Vorgang vor dem Benutzen einmal bestätigt, und zwar der ganze Weg von der Wurzel an: Ein Ordner, der unter gleichem Namen
 * woanders liegt oder dessen Eltern umbenannt sind, zählt nicht mehr.
 * Nicht für mehrere Threads gedacht: die App ruft alles aus einem Arbeits-Thread.
 */
final class DokumentAblage implements Ablage {
    /** Ein Dokument des Speichers. */
    static final class Kind {
        final String kennung, name; final boolean ordner;
        Kind(String kennung, String name, boolean ordner) { this.kennung = kennung; this.name = name; this.ordner = ordner; }
    }

    /** Das Dokument ließ sich über seine Kennung nicht ansprechen (gelöscht, ersetzt oder keine Freigabe mehr). */
    static final class Weg extends IOException { Weg() { super("TRESOR_ORDNER_NICHT_ERREICHBAR"); } }

    interface Speicher {
        /** Alle Kinder eines Ordners (die teure Abfrage). */
        List<Kind> kinder(String ordner) throws IOException;
        /** Genau ein Dokument, oder null, wenn der Speicher es nicht (mehr) kennt. */
        Kind eines(String kennung) throws IOException;
        /** Kennung des Ordners, in dem das Dokument jetzt liegt, oder null, wenn der Speicher es nicht sagen kann. */
        String elternVon(String kennung) throws IOException;
        /** Legt an und gibt die Kennung zurück; der Speicher darf den Namen geändert haben („ (1)“). */
        String anlegen(String ordner, boolean alsOrdner, String name) throws IOException;
        void loeschen(String kennung) throws IOException;
        /** Neuer Name im selben Ordner; gibt die (vielleicht neue) Kennung zurück. null = Fehler gemeldet; geschehen sein kann es trotzdem. */
        String umbenennen(String kennung, String name) throws IOException;
        byte[] lesen(String kennung, int grenze) throws IOException;
        OutputStream schreiben(String kennung) throws IOException;
        Kanal kanal(String kennung) throws IOException;
        long groesse(String kennung) throws IOException;
    }
    private interface Zugriff<T> { T mit(String kennung) throws IOException; }

    private final Speicher speicher;
    private final String wurzel;
    /** Pfad → Ordner, über Vorgänge hinweg. */
    private final Map<String, Kind> ordner = new HashMap<>();
    /** Nur im laufenden Vorgang: Ordnerpfad → Name → Dokument, und welche Ordner schon bestätigt sind. */
    private final Map<String, Map<String, Kind>> gelistet = new HashMap<>();
    private final Set<String> bestaetigt = new HashSet<>();
    private int tiefe;

    DokumentAblage(Speicher speicher, String wurzel) { this.speicher = speicher; this.wurzel = wurzel; }

    private static IOException fehler(String code) { return new IOException(code); }
    private static String eltern(String pfad) { int i = pfad.lastIndexOf('/'); return i < 0 ? "" : pfad.substring(0, i); }
    private static String name(String pfad) { return pfad.substring(pfad.lastIndexOf('/') + 1); }

    /** Verschachtelt erlaubt; erst mit dem äußersten Ende ist alles Gemerkte weg. */
    @Override public Vorgang vorgang() {
        tiefe++;
        return new Vorgang() {
            private boolean zu;
            @Override public void close() { if (zu) return; zu = true; if (--tiefe == 0) { gelistet.clear(); bestaetigt.clear(); } }
        };
    }

    private void darunterVergessen(String pfad) {
        String darunter = pfad + "/";
        ordner.keySet().removeIf(p -> p.startsWith(darunter));
        gelistet.keySet().removeIf(p -> p.equals(pfad) || p.startsWith(darunter));
        bestaetigt.removeIf(p -> p.equals(pfad) || p.startsWith(darunter));
    }
    private void vergessen(String pfad) {
        ordner.remove(pfad); darunterVergessen(pfad);
        Map<String, Kind> oben = pfad.isEmpty() ? null : gelistet.get(eltern(pfad));
        if (oben != null) oben.remove(name(pfad));
    }

    /** Heißt das Dokument noch so und liegt es noch direkt in diesem Ordner? */
    private boolean stimmt(Kind k, String elternKennung) throws IOException {
        Kind jetzt = speicher.eines(k.kennung);
        return jetzt != null && k.name.equals(jetzt.name) && k.ordner == jetzt.ordner && elternKennung.equals(speicher.elternVon(k.kennung));
    }

    /** Kennung eines Ordners oder null, wenn es ihn nicht gibt (oder dort eine Datei liegt). */
    private String ordnerKennung(String pfad) throws IOException {
        if (pfad.isEmpty()) return wurzel;
        if (ordner.containsKey(pfad)) {
            if (bestaetigt.contains(pfad)) return ordner.get(pfad).kennung;
            String oben = ordnerKennung(eltern(pfad)); // zuerst der Weg darüber; ist dort etwas neu, ist dieser Ordner schon vergessen
            if (oben == null) { vergessen(pfad); return null; }
            Kind da = ordner.get(pfad);
            if (da != null && !bestaetigt.contains(pfad)) {
                if (stimmt(da, oben)) bestaetigt.add(pfad);
                else { vergessen(pfad); da = null; }
            }
            if (da != null) return da.kennung;
        }
        Kind k = suchen(pfad);
        return k != null && k.ordner ? k.kennung : null;
    }

    private boolean liegtDort(String pfad, String kennung) throws IOException {
        String oben = ordnerKennung(eltern(pfad));
        return oben != null && stimmt(new Kind(kennung, name(pfad), true), oben);
    }

    /** Listet frisch auf und merkt es sich. Null, wenn es den Ordner nicht gibt. */
    private Map<String, Kind> auflisten(String pfad) throws IOException {
        for (int versuch = 0; ; versuch++) {
            String k = ordnerKennung(pfad);
            if (k == null) return null;
            List<Kind> kinder = null; IOException fehlt = null;
            try { kinder = speicher.kinder(k); } catch (IOException e) { fehlt = e; }
            // Ein mitten im Vorgang gelöschter oder ersetzter Ordner sieht je nach Speicher leer aus oder wirft: einmal neu suchen.
            if ((fehlt != null || kinder.isEmpty()) && versuch == 0 && !pfad.isEmpty() && !liegtDort(pfad, k)) { vergessen(pfad); continue; }
            if (fehlt != null) throw fehlt;
            Map<String, Kind> namen = new LinkedHashMap<>();
            for (Kind c : kinder) if (c.name != null && !namen.containsKey(c.name)) {
                namen.put(c.name, c);
                // Unterordner bleiben gemerkt (jede Übergabe hat ihren eigenen): der nächste Brief findet seinen Ordner ohne neue Liste.
                if (c.ordner) { String p = pfad.isEmpty() ? c.name : pfad + "/" + c.name; Kind alt = ordner.put(p, c); if (alt != null && !alt.kennung.equals(c.kennung)) darunterVergessen(p); }
            }
            gelistet.put(pfad, namen);
            return namen;
        }
    }

    /** Frisch im Ordner nachsehen. */
    private Kind frisch(String pfad) throws IOException {
        Map<String, Kind> namen = auflisten(eltern(pfad));
        Kind k = namen == null ? null : namen.get(name(pfad));
        if (k == null || !k.ordner) { ordner.remove(pfad); bestaetigt.remove(pfad); }
        else { ordner.put(pfad, k); bestaetigt.add(pfad); }
        return k;
    }

    /** Dokument zu einem Pfad oder null: gemerkt und bestätigt, sonst frisch. */
    private Kind suchen(String pfad) throws IOException {
        Map<String, Kind> namen = gelistet.get(eltern(pfad));
        Kind k = namen == null ? null : namen.get(name(pfad));
        String oben = k == null ? null : ordnerKennung(eltern(pfad));
        if (oben != null && stimmt(k, oben)) {
            if (k.ordner) { ordner.put(pfad, k); bestaetigt.add(pfad); }
            return k;
        }
        return frisch(pfad);
    }

    private String finden(String pfad) throws IOException {
        DateiAblage.pruefen(pfad);
        if (pfad.isEmpty()) return wurzel;
        if (ordner.containsKey(pfad)) { String k = ordnerKennung(pfad); if (k != null) return k; }
        Kind k = suchen(pfad);
        return k == null ? null : k.kennung;
    }

    String kennung(String pfad) throws IOException { try (Vorgang v = vorgang()) { return finden(pfad == null ? "" : pfad); } }

    /** Zugriff auf eine Datei; ist sie zwischen Nachsehen und Öffnen verschwunden, einmal frisch suchen. */
    private <T> T datei(String pfad, Zugriff<T> zugriff) throws IOException {
        try (Vorgang v = vorgang()) {
            String k = finden(pfad);
            if (k == null) throw fehler("TRESOR_DATEI_FEHLT");
            try { return zugriff.mit(k); }
            catch (Weg weg) {
                if (pfad.isEmpty()) throw weg;
                Kind neu = frisch(pfad);
                if (neu == null) throw fehler("TRESOR_DATEI_FEHLT");
                return zugriff.mit(neu.kennung);
            }
        }
    }

    private String anlegen(String elternPfad, String elternKennung, boolean alsOrdner, String name) throws IOException {
        String kennung = speicher.anlegen(elternKennung, alsOrdner, name);
        // Manche Anbieter hängen „ (1)“ an, wenn der Name schon da war: dann nichts davon behalten.
        Kind probe = speicher.eines(kennung);
        if (probe == null) for (Kind k : speicher.kinder(elternKennung)) if (kennung.equals(k.kennung)) probe = k;
        if (probe == null || !name.equals(probe.name)) {
            try { speicher.loeschen(kennung); } catch (IOException ignoriert) { }
            throw fehler("TRESOR_DATEI_DA");
        }
        Kind neu = new Kind(kennung, name, alsOrdner);
        Map<String, Kind> namen = gelistet.get(elternPfad);
        if (namen != null) namen.put(name, neu);
        if (alsOrdner) { String pfad = elternPfad.isEmpty() ? name : elternPfad + "/" + name; ordner.put(pfad, neu); bestaetigt.add(pfad); }
        return kennung;
    }

    @Override public List<String> liste(String pfad) throws IOException {
        DateiAblage.pruefen(pfad);
        try (Vorgang v = vorgang()) {
            Map<String, Kind> namen = auflisten(pfad);
            List<String> aus = namen == null ? new ArrayList<>() : new ArrayList<>(namen.keySet());
            Collections.sort(aus);
            return aus;
        }
    }

    @Override public boolean gibtEs(String pfad) throws IOException { try (Vorgang v = vorgang()) { return finden(pfad) != null; } }

    @Override public boolean istOrdner(String pfad) throws IOException {
        DateiAblage.pruefen(pfad);
        try (Vorgang v = vorgang()) { return ordnerKennung(pfad) != null; }
    }

    @Override public void ordner(String pfad) throws IOException {
        DateiAblage.pruefen(pfad);
        try (Vorgang v = vorgang()) { ordnerSichern(pfad); }
    }

    private String ordnerSichern(String pfad) throws IOException {
        String da = ordnerKennung(pfad);
        if (da != null) return da;
        String oben = ordnerSichern(eltern(pfad));
        Map<String, Kind> namen = gelistet.get(eltern(pfad));
        if (namen != null && namen.containsKey(name(pfad))) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); // dort liegt eine Datei
        return anlegen(eltern(pfad), oben, true, name(pfad));
    }

    @Override public byte[] lesen(String pfad, int grenze) throws IOException { return datei(pfad, k -> speicher.lesen(k, grenze)); }

    @Override public OutputStream neu(String pfad) throws IOException {
        DateiAblage.pruefen(pfad);
        if (pfad.isEmpty()) throw fehler("TRESOR_PFAD");
        try (Vorgang v = vorgang()) {
            String oben = ordnerSichern(eltern(pfad));
            if (suchen(pfad) != null) throw fehler("TRESOR_DATEI_DA");
            return speicher.schreiben(anlegen(eltern(pfad), oben, false, name(pfad)));
        }
    }

    @Override public Kanal kanal(String pfad) throws IOException { return datei(pfad, speicher::kanal); }
    @Override public long groesse(String pfad) throws IOException { return datei(pfad, speicher::groesse); }

    @Override public boolean umbenennen(String pfad, String neuerName) throws IOException {
        DateiAblage.pruefen(pfad); DateiAblage.pruefen(neuerName);
        if (pfad.isEmpty() || neuerName.isEmpty() || neuerName.indexOf('/') >= 0) throw fehler("TRESOR_PFAD");
        try (Vorgang v = vorgang()) {
            Kind alt = suchen(pfad);
            if (alt == null) throw fehler("TRESOR_DATEI_FEHLT");
            String ziel = eltern(pfad).isEmpty() ? neuerName : eltern(pfad) + "/" + neuerName;
            if (suchen(ziel) != null) throw fehler("TRESOR_DATEI_DA");
            String neu = speicher.umbenennen(alt.kennung, neuerName);
            vergessen(pfad);
            Kind jetzt = neu == null ? null : speicher.eines(neu);
            if (jetzt == null) { // nicht glauben, frisch nachsehen: Umbenennen kann trotz gemeldetem Fehler gelungen sein
                Map<String, Kind> frisch = auflisten(eltern(pfad));
                if (frisch == null) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR");
                boolean alterNameDa = frisch.containsKey(name(pfad)), neuerNameDa = frisch.containsKey(neuerName);
                if (neuerNameDa != alterNameDa) return neuerNameDa;
                throw fehler(alterNameDa ? "TRESOR_NICHT_VERFUEGBAR" : "TRESOR_DATEI_FEHLT");
            }
            if (!neuerName.equals(jetzt.name)) { // der Speicher hat den Namen geändert („ (1)“): zurück, nie löschen
                speicher.umbenennen(neu, name(pfad));
                return false;
            }
            Map<String, Kind> namen = gelistet.get(eltern(pfad));
            if (namen != null) namen.put(neuerName, jetzt);
            return true;
        }
    }

    @Override public void loeschen(String pfad) throws IOException {
        try (Vorgang v = vorgang()) {
            String k = finden(pfad);
            if (k == null) return;
            try { speicher.loeschen(k); }
            catch (IOException e) { if (pfad.isEmpty() || frisch(pfad) != null) throw fehler("TRESOR_ORDNER_NICHT_ERREICHBAR"); }
            vergessen(pfad);
        }
    }
}
