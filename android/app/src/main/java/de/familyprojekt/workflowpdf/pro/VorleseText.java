package de.familyprojekt.workflowpdf.pro;

import java.util.ArrayList;
import java.util.List;

/**
 * Regeln fürs Vorlesen (Klaus' Tablet, 22.12.2026), rein und ohne Android, damit die JVM-Probe sie prüfen kann.
 * Androids TextToSpeech nimmt je Aufruf nur begrenzt viel Text (getMaxSpeechInputLength); längerer Text geht in Stücken hinein,
 * getrennt am Satzende, sonst am Leerzeichen, nie mitten in einem Zeichenpaar. Es geht kein Zeichen außer Leerraum am Rand verloren.
 */
final class VorleseText {
    private VorleseText() {}

    static List<String> stuecke(String text, int hoechstens) {
        List<String> aus = new ArrayList<>();
        String rest = text == null ? "" : text.trim();
        int max = Math.max(20, hoechstens);
        while (rest.length() > max) {
            int schnitt = satzende(rest, max);
            if (schnitt <= 0) { schnitt = rest.lastIndexOf(' ', max); }
            if (schnitt <= 0) { schnitt = Character.isHighSurrogate(rest.charAt(max - 1)) ? max - 1 : max; }
            String teil = rest.substring(0, schnitt).trim();
            if (!teil.isEmpty()) aus.add(teil);
            rest = rest.substring(schnitt).trim();
        }
        if (!rest.isEmpty()) aus.add(rest);
        return aus;
    }
    /** Stelle hinter dem letzten Satzende vor {@code max}, aber nicht im ersten Viertel (sonst winzige Stücke); sonst 0. */
    private static int satzende(String t, int max) {
        for (int i = max - 1; i > max / 4; i--) {
            char c = t.charAt(i);
            if (c == '\n') return i;
            if (c != ' ') continue;
            char v = t.charAt(i - 1);
            if (v == '.' || v == '!' || v == '?' || v == ':' || v == ';' || v == '\u061F' || v == '\u061B' || v == '\u2026') return i;
        }
        return 0;
    }
    /** Werte aus der Oberfläche nie ungeprüft an die Sprachausgabe geben. */
    static float grenze(Double wert, double von, double bis, double vorgabe) {
        double w = wert == null || wert.isNaN() || wert.isInfinite() ? vorgabe : wert;
        return (float) Math.max(von, Math.min(bis, w));
    }
    /** Nur Stimmen anbieten und benutzen, die auf dem Gerät liegen: eine Netz-Stimme schickte den Text an ihren Anbieter. */
    static boolean erlaubt(boolean brauchtNetz, boolean nichtGeladen) { return !brauchtNetz && !nichtGeladen; }
}
