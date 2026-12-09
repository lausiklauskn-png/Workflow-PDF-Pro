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
    static final String COOP = "Cross-Origin-Opener-Policy", COEP = "Cross-Origin-Embedder-Policy", DIP = "Document-Isolation-Policy";
    private Isolation() {}

    /** Mehrere Rechenkerne (Klaus 09.12.2026: „Ja, Freigabe für mehrere Rechenkerne bauen lassen.“): JEDE eigene Antwort von
     *  localhost trägt COOP/COEP – auch Skripte, Worker, .mjs, .wasm und Modelle. Sonst blockiert die isolierte Seite Worker aus
     *  Dateien ohne COEP (gefunden im Emulator der CI) und onnxruntime-web kann keine Fäden starten. Fremde Hosts nie. */
    static boolean eigeneAntwort(String host) { return "localhost".equals(host); }

    /** Eigene HTML-Seite von localhost (Hauptseite oder Rahmen)? (Für die Probe; die Hülle nimmt {@link #eigeneAntwort}.) */
    static boolean eigeneSeite(String host, String pfad, String mime) {
        if (!"localhost".equals(host)) return false;
        if (mime != null && mime.toLowerCase(java.util.Locale.ROOT).startsWith("text/html")) return true;
        return pfad != null && (pfad.endsWith(".html") || pfad.endsWith("/"));
    }

    /** Vorhandene Kopfzeilen plus COOP same-origin und COEP credentialless (fremde Inhalte laden weiter, nur ohne Cookies). */
    static Map<String, String> mitKopf(Map<String, String> alt) {
        Map<String, String> k = alt == null ? new HashMap<>() : new HashMap<>(alt);
        k.put(COOP, "same-origin"); k.put(COEP, "credentialless");
        // Android-WebView kennt COOP nicht und gibt darum nie crossOriginIsolated/SharedArrayBuffer (gemessen im Emulator, WebView 124:
        // sab=false). Neuere Chromium-Fassungen isolieren ein Dokument auch über Document-Isolation-Policy; unbekannt = wirkungslos.
        k.put(DIP, "isolate-and-credentialless");
        return k;
    }
}
