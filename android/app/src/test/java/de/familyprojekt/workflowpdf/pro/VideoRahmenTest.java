package de.familyprojekt.workflowpdf.pro;

import org.junit.Test;
import static org.junit.Assert.*;

/** Video-Handbuch: nur die Videoseite, nur https, nur im Rahmen – nie statt der App. */
public final class VideoRahmenTest {
    private static boolean geht(String schema, String wirt, int port, String pfad, boolean haupt) { return VideoRahmen.erlaubt(schema, wirt, port, pfad, haupt); }
    @Test public void nurDieVideoseiteImRahmen() {
        assertTrue(geht("https", "lausiklauskn-png.github.io", -1, "/Family-Projekt.de-Video/abspielen.html", false));
        assertFalse("die App wird nie weggeleitet", geht("https", "lausiklauskn-png.github.io", -1, "/Family-Projekt.de-Video/abspielen.html", true));
        assertFalse(geht("http", "lausiklauskn-png.github.io", -1, "/Family-Projekt.de-Video/abspielen.html", false));
        assertFalse(geht("https", "lausiklauskn-png.github.io", -1, "/Workflow-PDF/", false));
        assertFalse(geht("https", "lausiklauskn-png.github.io", -1, "/Family-Projekt.de-Video/../Workflow-PDF/", false));
        assertFalse(geht("https", "lausiklauskn-png.github.io", 8443, "/Family-Projekt.de-Video/abspielen.html", false));
        assertFalse(geht("https", "lausiklauskn-png.github.io.example.org", -1, "/Family-Projekt.de-Video/abspielen.html", false));
        assertFalse(geht("https", null, -1, null, false));
        assertFalse(geht(null, "lausiklauskn-png.github.io", -1, "/Family-Projekt.de-Video/", false));
    }
}
