package de.familyprojekt.tresor;

import static org.junit.Assert.*;
import java.io.IOException;
import org.junit.Test;

public class AppAufrufTest {
    /** Vertrag zwischen den Pro-Apps: String-Extra „fp_oeffnen“. */
    @Test public void extraName() { assertEquals("fp_oeffnen", AppAufruf.EXTRA); }

    @Test public void leerHeisstNurStarten() throws IOException {
        assertNull(AppAufruf.pruefen(null));
        assertNull(AppAufruf.pruefen(""));
        assertNull(AppAufruf.pruefen("   "));
    }

    @Test public void mailAuftragGehtUnveraendertDurch() throws IOException {
        String a = "{\"art\":\"mail\",\"datei\":\"Muster – Rechnung.eml\",\"messageId\":\"<probe-1@muster.invalid>\",\"id\":\"a1b2\",\"verweis\":\"Mail/a1b2\"}";
        assertEquals(a, AppAufruf.pruefen(a));
    }

    @Test public void kaputtOderZuGrossWirdAbgewiesen() {
        String[] schlecht = { "kein json", "[1,2]", "{\"datei\":\"x.eml\"}", "{\"art\":\"\"}", "{\"art\":5}",
            "{\"art\":\"" + "x".repeat(41) + "\"}", "{\"art\":\"mail\",\"datei\":\"" + "x".repeat(4100) + "\"}" };
        for (String s : schlecht) {
            try { AppAufruf.pruefen(s); fail("angenommen: " + s.substring(0, Math.min(40, s.length()))); }
            catch (IOException e) { assertEquals("APP_AUFTRAG_UNGUELTIG", e.getMessage()); }
        }
    }
}
