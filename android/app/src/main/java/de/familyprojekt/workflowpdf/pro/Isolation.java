package de.familyprojekt.workflowpdf.pro;

import java.util.HashMap;
import java.util.Map;

/**
 * Eigene Seiten im Rahmen (Klaus' Gerätetest 1.0.23, 09.12.2026: „Pro-App-Verbund (Vorschau)“ → ERR_BLOCKED_BY_RESPONSE).
 * Seit Whisper auf mehreren Kernen (1.0.21) trägt die Hauptseite COOP/COEP (ModellAblagePlugin, gepinnt, unverändert). Eine Seite mit
 * „Cross-Origin-Embedder-Policy“ darf nur Rahmen einbetten, die selbst COEP tragen – native/pro-verbund.html hatte keine und wurde
 * blockiert. Deshalb bekommen eigene HTML-Seiten von https://localhost dieselben Kopfzeilen, auch im Rahmen und über den Service Worker.
 */
final class Isolation {
    static final String COOP = "Cross-Origin-Opener-Policy", COEP = "Cross-Origin-Embedder-Policy";
    private Isolation() {}

    /** Eigene HTML-Seite von localhost (Hauptseite oder Rahmen)? Nur dann gehören die Kopfzeilen dazu. */
    static boolean eigeneSeite(String host, String pfad, String mime) {
        if (!"localhost".equals(host)) return false;
        if (mime != null && mime.toLowerCase(java.util.Locale.ROOT).startsWith("text/html")) return true;
        return pfad != null && (pfad.endsWith(".html") || pfad.endsWith("/"));
    }

    /** Vorhandene Kopfzeilen plus COOP same-origin und COEP credentialless (fremde Inhalte laden weiter, nur ohne Cookies). */
    static Map<String, String> mitKopf(Map<String, String> alt) {
        Map<String, String> k = alt == null ? new HashMap<>() : new HashMap<>(alt);
        k.put(COOP, "same-origin"); k.put(COEP, "credentialless");
        return k;
    }
}
