package de.familyprojekt.workflowpdf.pro;

import org.junit.Test;
import static org.junit.Assert.*;

public final class ProSpeechTest {
    /** Nummern aus android.speech.SpeechRecognizer: 5 Client, 10 zu viele Anfragen, 11 Dienst getrennt, 6 Stille, 7 nichts erkannt, 12/13 Sprache fehlt. */
    @Test public void verbindungsfehlerVorDemErstenRueckrufIstSchweigen() {
        for (int code : new int[]{5, 10, 11}) { assertTrue("" + code, ProSpeechPlugin.keineVerbindung(false, code)); assertFalse("mitten in der Aufnahme: " + code, ProSpeechPlugin.keineVerbindung(true, code)); }
        for (int code : new int[]{1, 2, 3, 6, 7, 8, 9, 12, 13}) assertFalse("eigener Grund: " + code, ProSpeechPlugin.keineVerbindung(false, code));
        assertEquals("fehlendes Sprachpaket bleibt das", "language-unavailable", ProSpeechPlugin.error(12)); assertEquals("language-unavailable", ProSpeechPlugin.error(13));
    }
    @Test public void nurGeraetLaesstOhneDienstNichtsZu() {
        assertFalse("sonst nähme es den Standarddienst", ProSpeechPlugin.erlaubt(true, false)); assertTrue(ProSpeechPlugin.erlaubt(true, true));
        assertTrue("ohne Schalter wie bisher", ProSpeechPlugin.erlaubt(false, false)); assertTrue(ProSpeechPlugin.erlaubt(false, true));
    }
    @Test public void dreiSekundenBisEsAlsSchweigenGilt() { assertEquals(3000, ProSpeechPlugin.ANLAUF); }
}
