package de.familyprojekt.tresor;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * „In ‹App› öffnen“ mit Ziel (BookLedgerPro Bausitzung J, Klaus' Gerätetest 09.12.2026; übernommen aus BookLedgerPro
 * main f5dd1a8 in das gemeinsame Paket): beim Start einer anderen Pro-App geht ein String-Extra {@code fp_oeffnen} mit,
 * damit sie gleich an der richtigen Stelle aufgeht – z. B. bei einer Mail
 * {@code {"art":"mail","datei":"<Name .eml im Fach>","messageId":"<Message-ID>","id":"<Eintrags-id>","verweis":"<Verweis>"}}.
 * Ohne Auftrag (leer) wird die App nur gestartet, wie bisher. Rein und ohne Android (nur {@link Json}), damit die
 * JVM-Probe ihn prüft. Der Aufrufer (Plugin der App) ruft {@link #pruefen} und setzt {@link #EXTRA}.
 */
public final class AppAufruf {
    public static final String EXTRA = "fp_oeffnen";
    public static final int MAX_ZEICHEN = 4096;
    private AppAufruf() {}

    /** Leer/null → null (nur starten). Sonst ein JSON-Objekt mit Text-Feld „art“ (1–40 Zeichen), höchstens 4096 Zeichen;
     *  alles andere: IOException „APP_AUFTRAG_UNGUELTIG“ (dann wird nichts gestartet). Gibt den Text unverändert zurück. */
    public static String pruefen(String auftrag) throws IOException {
        if (auftrag == null || auftrag.trim().isEmpty()) return null;
        if (auftrag.length() > MAX_ZEICHEN || auftrag.getBytes(StandardCharsets.UTF_8).length > 4 * MAX_ZEICHEN) throw new IOException("APP_AUFTRAG_UNGUELTIG");
        Map<String, Object> m;
        try { m = Json.objekt(auftrag); } catch (IOException | RuntimeException e) { throw new IOException("APP_AUFTRAG_UNGUELTIG"); }
        Object art = m == null ? null : m.get("art");
        if (!(art instanceof String) || ((String) art).isEmpty() || ((String) art).length() > 40) throw new IOException("APP_AUFTRAG_UNGUELTIG");
        return auftrag;
    }
}
