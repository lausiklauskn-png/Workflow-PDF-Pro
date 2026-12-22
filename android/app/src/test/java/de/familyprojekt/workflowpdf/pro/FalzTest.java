package de.familyprojekt.workflowpdf.pro;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class FalzTest {
    @Test public void fensterpunkteWerdenCssPixelDerSeite() {
        assertEquals("{\"art\":\"senkrecht\",\"von\":466,\"bis\":466}", Falz.teil(true, 1224, 1224, 0, 2.625f));
        assertEquals("{\"art\":\"waagerecht\",\"von\":400,\"bis\":420}", Falz.teil(false, 863, 903, 63, 2f));
    }
}
