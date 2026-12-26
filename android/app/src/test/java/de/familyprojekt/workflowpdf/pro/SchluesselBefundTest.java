package de.familyprojekt.workflowpdf.pro;

import static org.junit.Assert.*;
import java.security.*;
import javax.crypto.*;
import org.junit.Test;

/** Nur ein eindeutiger Befund heißt „verloren“; ein vorübergehender Fehler des Schlüsselspeichers verwirft nichts (HS-WPP 26.12.2026). */
public class SchluesselBefundTest {
    private static String code(Exception fehler, boolean lebt, int[] mal) {
        try { SchluesselBefund.holen(() -> { mal[0]++; throw fehler; }, () -> lebt, 0); return "kein Fehler"; } catch (Exception e) { return e.getMessage(); }
    }
    @Test public void eindeutigVerloren() {
        for (Exception e : new Exception[]{new AEADBadTagException("x"), new InvalidKeyException("x", new AEADBadTagException("y")), new IllegalArgumentException("base64")}) {
            int[] mal = {0}; assertEquals(e.toString(), SchluesselBefund.VERLOREN, code(e, true, mal)); assertEquals("nicht wiederholt", 1, mal[0]);
        }
    }
    @Test public void voruebergehendNieVerloren() {
        for (Exception e : new Exception[]{new InvalidKeyException("Keystore operation failed"), new UnrecoverableKeyException("x"), new IllegalBlockSizeException("x"), new KeyStoreException("x"), new ProviderException("Dienst startet neu")}) {
            int[] mal = {0}; assertEquals(e.toString(), SchluesselBefund.SPAETER, code(e, true, mal)); assertEquals("dreimal versucht", 3, mal[0]);
        }
    }
    @Test public void fehltNurWennDerSpeicherArbeitet() {
        assertEquals(SchluesselBefund.VERLOREN, code(new SchluesselBefund.Fehlt(), true, new int[1]));
        assertEquals("der Speicher selbst antwortet nicht", SchluesselBefund.SPAETER, code(new SchluesselBefund.Fehlt(), false, new int[1]));
    }
    @Test public void kommtBeimZweitenMal() throws Exception {
        int[] mal = {0}; byte[] key = {1, 2};
        assertSame(key, SchluesselBefund.holen(() -> { if (mal[0]++ == 0) throw new ProviderException("gleich"); return key; }, () -> true, 0));
    }
    private static String anlegen(SchluesselBefund.Lebt da, SchluesselBefund.Lebt lebt) {
        try { return SchluesselBefund.fehltSicher(da, lebt, 0) ? "anlegen" : "ist da"; } catch (Exception e) { return e.getMessage(); }
    }
    @Test public void angelegtNurWennErSicherFehlt() {
        int[] mal = {0};
        assertEquals("einmal fälschlich nicht gemeldet: nie überschreiben", "ist da", anlegen(() -> ++mal[0] > 1, () -> true)); assertEquals(2, mal[0]);
        assertEquals("fehlt, der Speicher arbeitet", "anlegen", anlegen(() -> false, () -> true));
        assertEquals("der Speicher arbeitet nicht", SchluesselBefund.SPAETER, anlegen(() -> false, () -> false));
        assertEquals("der Probe-Schlüssel scheitert", SchluesselBefund.SPAETER, anlegen(() -> false, () -> { throw new ProviderException("Dienst startet neu"); }));
        assertEquals("schon das Nachsehen scheitert", SchluesselBefund.SPAETER, anlegen(() -> { throw new KeyStoreException("x"); }, () -> true));
    }
}
