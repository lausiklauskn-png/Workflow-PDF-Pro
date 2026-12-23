package de.familyprojekt.fenster;

import org.junit.Test;
import static org.junit.Assert.*;

public final class TastaturHilfeTest {
    @Test public void hilftNurBeiBeschreibbaremFeldMitFokusOhneTastatur() {
        assertTrue(TastaturHilfe.darfHelfen(true, true, false, false, false, false));
        assertFalse("kein beschreibbares Feld", TastaturHilfe.darfHelfen(false, true, false, false, false, false));
        assertFalse("App nicht vorn", TastaturHilfe.darfHelfen(true, false, false, false, false, false));
        assertFalse("Tastatur ist schon da", TastaturHilfe.darfHelfen(true, true, true, true, false, false));
        assertFalse("Person hat sie seit dem Tipp geschlossen", TastaturHilfe.darfHelfen(true, true, false, true, false, false));
    }
    @Test public void angeschlosseneTastaturBleibtInRuhe() {
        assertFalse("DeX mit Tastatur", TastaturHilfe.darfHelfen(true, true, false, false, true, false));
        assertTrue("Android soll sie trotzdem zeigen", TastaturHilfe.darfHelfen(true, true, false, false, true, true));
    }
    @Test public void nurEinKurzerTippZaehlt() {
        assertTrue(TastaturHilfe.istTipp(2, 2, 90, 21)); assertFalse("gezogen", TastaturHilfe.istTipp(0, 60, 90, 21));
        assertFalse("lange gehalten", TastaturHilfe.istTipp(0, 0, 700, 21));
    }
}
