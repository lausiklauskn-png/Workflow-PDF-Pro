package de.familyprojekt.workflowpdf.pro;

import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

/** Vorlesen über Androids Sprachausgabe (Klaus' Tablet, 22.12.2026). Nur erfundene Texte. */
public final class VorleseTextTest {
    private static String ohneLeer(String s) { return s.replaceAll("\\s+", ""); }

    @Test public void kurzerTextBleibtEinStueck() {
        assertEquals(List.of("Guten Tag."), VorleseText.stuecke("  Guten Tag. ", 100));
        assertTrue(VorleseText.stuecke("   ", 100).isEmpty());
        assertTrue(VorleseText.stuecke(null, 100).isEmpty());
    }
    @Test public void langerTextAmSatzendeUndNichtsGehtVerloren() {
        StringBuilder b = new StringBuilder();
        for (int i = 1; i <= 60; i++) b.append("Das ist der erfundene Satz Nummer ").append(i).append(". ");
        List<String> l = VorleseText.stuecke(b.toString(), 200);
        assertTrue(l.size() > 5);
        for (String s : l) { assertTrue(s.length() <= 200); assertTrue(s, s.endsWith(".")); }
        assertEquals(ohneLeer(b.toString()), ohneLeer(String.join("", l)));
    }
    @Test public void ohneSatzendeAmLeerzeichenSonstHart() {
        List<String> woerter = VorleseText.stuecke("wort ".repeat(50), 40);
        for (String s : woerter) { assertTrue(s.length() <= 40); assertTrue(s, s.endsWith("wort")); }
        String wurm = "x".repeat(95);
        assertEquals(wurm, String.join("", VorleseText.stuecke(wurm, 40)));
    }
    @Test public void zeichenpaareWerdenNieZerschnitten() {
        String paare = "\uD83D\uDE00".repeat(45);
        List<String> l = VorleseText.stuecke(paare, 21);
        for (String s : l) { assertFalse(Character.isHighSurrogate(s.charAt(s.length() - 1))); assertFalse(Character.isLowSurrogate(s.charAt(0))); }
        assertEquals(paare, String.join("", l));
    }
    @Test public void arabischesFragezeichenTrennt() {
        List<String> l = VorleseText.stuecke("متى ينتهي هذا العقد؟ أرسل لي الجواب من فضلك", 30);
        assertEquals("متى ينتهي هذا العقد؟", l.get(0));
    }
    @Test public void werteBleibenInDenGrenzen() {
        assertEquals(1f, VorleseText.grenze(null, 0.5, 2, 1), 0f);
        assertEquals(2f, VorleseText.grenze(9d, 0.5, 2, 1), 0f);
        assertEquals(0.5f, VorleseText.grenze(-1d, 0.5, 2, 1), 0f);
        assertEquals(1f, VorleseText.grenze(Double.NaN, 0.5, 2, 1), 0f);
    }
    @Test public void nurStimmenAufDemGeraet() {
        assertTrue(VorleseText.erlaubt(false, false));
        assertFalse("Netz-Stimme schickte den Text fort", VorleseText.erlaubt(true, false));
        assertFalse(VorleseText.erlaubt(false, true));
    }
}
