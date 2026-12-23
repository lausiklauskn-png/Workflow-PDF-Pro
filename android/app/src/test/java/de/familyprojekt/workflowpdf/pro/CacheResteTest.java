package de.familyprojekt.workflowpdf.pro;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import org.junit.Test;
import static org.junit.Assert.*;

/** Lesbare Reste im Cache: Übergaben nach einem Tag, Schreibdateien nur, wenn sie niemand mehr braucht. */
public final class CacheResteTest {
    private static final long JETZT = 1_800_000_000_000L;
    private static File leer() throws IOException { return Files.createTempDirectory("reste").toFile(); }
    private static File uebergabe(File ordner, String id, long alter) throws IOException {
        File platz = new File(ordner, id); assertTrue(platz.mkdir()); File f = new File(platz, "Brief.pdf"); Files.write(f.toPath(), new byte[]{1});
        assertTrue(f.setLastModified(JETZT - alter)); assertTrue(platz.setLastModified(JETZT - alter)); return f;
    }
    @Test public void uebergabenGehenNachEinemTag() throws Exception {
        File o = leer(); File alt = uebergabe(o, "alt", CacheReste.TAG + 60_000), jung = uebergabe(o, "jung", CacheReste.TAG - 60_000), laeuft = uebergabe(o, "laeuft", 3 * CacheReste.TAG), voraus = uebergabe(o, "voraus", -3 * CacheReste.TAG);
        assertEquals(2, CacheReste.uebergaben(o, JETZT, new HashSet<>(Collections.singletonList("laeuft"))));
        assertFalse(alt.exists()); assertFalse(alt.getParentFile().exists()); assertFalse("Uhr war verstellt", voraus.exists());
        assertTrue("eine andere App liest sie vielleicht noch", jung.exists()); assertTrue("es wird noch geschrieben", laeuft.exists());
    }
    @Test public void neueDateiImAltenOrdnerBleibt() throws Exception {
        File o = leer(), f = uebergabe(o, "a", 1000); assertTrue(f.getParentFile().setLastModified(JETZT - 3 * CacheReste.TAG));
        assertEquals(0, CacheReste.uebergaben(o, JETZT, new HashSet<>())); assertTrue(f.exists());
    }
    @Test public void schreibdateiBleibtBisSieFertigIst() throws Exception {
        File o = leer(), rest = new File(o, "record-alt.tmp"); Files.write(rest.toPath(), new byte[]{1}); File laeuft = CacheReste.schreibdatei(o);
        assertEquals(1, CacheReste.schreibReste(o)); assertFalse(rest.exists()); assertTrue("laufendes Schreiben", laeuft.exists());
        CacheReste.weg(laeuft); assertFalse(laeuft.exists()); assertEquals(0, CacheReste.schreibReste(o));
    }
    @Test public void ohneOrdnerNichts() { File f = new File("/gibt/es/nicht"); assertEquals(0, CacheReste.schreibReste(f)); assertEquals(0, CacheReste.uebergaben(f, JETZT, new HashSet<>(Arrays.asList("x")))); }
}
