package de.familyprojekt.workflowpdf.pro;

import java.security.GeneralSecurityException;

/**
 * Androids Schlüsselspeicher meldet auch vorübergehend Fehler (Dienst startet neu, ausgelastet, gleich nach dem Einschalten). Nur ein eindeutiger Befund
 * heißt „Schlüssel verloren“: danach darf Verschlüsseltes verworfen und ein neuer Schlüssel angelegt werden. Alles andere heißt „später noch einmal“.
 */
final class SchluesselBefund {
    static final String VERLOREN = "VAULT_ZWISCHEN_VERLOREN", SPAETER = "VAULT_ZWISCHEN_SPAETER";
    interface Schritt { byte[] tun() throws Exception; }
    interface Lebt { boolean pruefen() throws Exception; }
    /** Der Schlüssel fehlt im Schlüsselspeicher. Androids Speicher antwortet so auch bei einem eigenen Fehler: gilt erst, wenn er sonst arbeitet. */
    static final class Fehlt extends GeneralSecurityException { Fehlt() { super("DEVICE_KEY"); } }
    private SchluesselBefund() {}

    static boolean eindeutig(Throwable error) {
        for (Throwable t = error; t != null; t = t.getCause() == t ? null : t.getCause()) {
            if (t instanceof javax.crypto.AEADBadTagException || t instanceof IllegalArgumentException) return true;
            if (t.getClass().getName().endsWith(".KeyPermanentlyInvalidatedException")) return true;
        }
        return false;
    }
    /**
     * Vor dem Anlegen eines Schlüssels: noch einmal nachsehen (bis zu dreimal). false = er ist doch da; true = er fehlt sicher, der Speicher arbeitet sonst.
     * Alles andere: SPAETER, dann wird nichts angelegt.
     */
    static boolean fehltSicher(Lebt da, Lebt lebt, long pauseMs) throws Exception {
        try {
            for (int i = 0; i < 3; i++) { if (i > 0) Thread.sleep(pauseMs * i); if (da.pruefen()) return false; }
            if (lebt.pruefen()) return true;
        } catch (GeneralSecurityException | java.io.IOException | RuntimeException error) { throw new java.io.IOException(SPAETER, error); }
        throw new java.io.IOException(SPAETER);
    }
    /** Bis zu drei Versuche; wirft den Code zum Befund. */
    static byte[] holen(Schritt schritt, Lebt lebt, long pauseMs) throws Exception {
        for (int i = 0; ; i++) {
            Exception fehler;
            try { return schritt.tun(); } catch (GeneralSecurityException | RuntimeException error) { fehler = error; }
            if (eindeutig(fehler)) throw new java.io.IOException(VERLOREN);
            if (i >= 2) {
                boolean weg = false;
                if (fehler instanceof Fehlt) try { weg = lebt.pruefen(); } catch (GeneralSecurityException | java.io.IOException | RuntimeException error) { weg = false; }
                throw new java.io.IOException(weg ? VERLOREN : SPAETER);
            }
            Thread.sleep(pauseMs * (i + 1));
        }
    }
}
