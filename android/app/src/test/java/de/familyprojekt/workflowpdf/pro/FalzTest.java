package de.familyprojekt.workflowpdf.pro;

import org.junit.Test;
import static org.junit.Assert.*;

public class FalzTest {
    @Test public void fehlenderFensterdienstHaeltDieAppNichtAuf() {
        assertFalse(Falz.ohneFolgen(() -> { throw new NoClassDefFoundError("androidx.window.extensions.WindowExtensions"); }));
        assertFalse(Falz.ohneFolgen(() -> { throw new IllegalStateException("Fensterdienst"); }));
        assertTrue(Falz.ohneFolgen(() -> { }));
    }
    @Test public void fensterpunkteWerdenCssPixelDerSeite() {
        assertEquals("{\"art\":\"senkrecht\",\"von\":466,\"bis\":466}", Falz.teil(true, 1224, 1224, 0, 2.625f));
        assertEquals("{\"art\":\"waagerecht\",\"von\":400,\"bis\":420}", Falz.teil(false, 863, 903, 63, 2f));
    }
}
