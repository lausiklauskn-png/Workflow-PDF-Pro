package de.familyprojekt.workflowpdf.pro;

import java.util.HashMap;
import java.util.Map;
import org.junit.Test;
import static org.junit.Assert.*;

/** Klaus' Gerätetest 1.0.23: die Verbund-Karte im Rahmen braucht dieselben COOP/COEP-Kopfzeilen wie die Hauptseite. */
public final class IsolationTest {
    @Test public void eigeneHtmlSeitenAuchImRahmen() {
        assertTrue(Isolation.eigeneSeite("localhost", "/native/pro-verbund.html", "text/html"));
        assertTrue(Isolation.eigeneSeite("localhost", "/native/pro-verbund.html", null));
        assertTrue(Isolation.eigeneSeite("localhost", "/", "text/html; charset=utf-8"));
        assertFalse(Isolation.eigeneSeite("localhost", "/native/native-verbund-karte.js", "application/javascript"));
        assertFalse(Isolation.eigeneSeite("example.org", "/seite.html", "text/html"));
        assertFalse(Isolation.eigeneSeite(null, "/x.html", "text/html"));
    }
    @Test public void jedeEigeneAntwortAuchWorkerUndModelle() {
        assertTrue(Isolation.eigeneAntwort("localhost"));
        assertFalse(Isolation.eigeneAntwort("example.org"));
        assertFalse(Isolation.eigeneAntwort("localhost.example.org"));
        assertFalse(Isolation.eigeneAntwort(null));
    }
    @Test public void kopfzeilenErgaenztNichtsVerloren() {
        Map<String, String> alt = new HashMap<>(); alt.put("Cache-Control", "no-cache");
        Map<String, String> neu = Isolation.mitKopf(alt);
        assertEquals("credentialless", neu.get("Cross-Origin-Embedder-Policy"));
        assertEquals("same-origin", neu.get("Cross-Origin-Opener-Policy"));
        assertEquals("isolate-and-credentialless", neu.get("Document-Isolation-Policy"));
        assertEquals("no-cache", neu.get("Cache-Control"));
        assertFalse(alt.containsKey("Cross-Origin-Embedder-Policy"));
        assertEquals("credentialless", Isolation.mitKopf(null).get("Cross-Origin-Embedder-Policy"));
    }
}
