package de.familyprojekt.workflowpdf.pro;

import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import de.familyprojekt.tresor.*;
import java.io.*;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class TresorAndroid7Test {
    @Test public void anlegenSendenLesen() throws Exception {
        assertEquals(24, Build.VERSION.SDK_INT);
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext(); String authority = c.getPackageName() + ".fixture.documents", pw = "Erfundenes Kennwort 1";
        c.getContentResolver().call(Uri.parse("content://" + authority), "fixture-reset", null, null);
        Uri baum = DocumentsContract.buildTreeDocumentUri(authority, "vaultA"); File w = new File(c.getCacheDir(), "fixture-documents/vaultA");
        byte[] b = "Erfundener Brief".getBytes("UTF-8");
        try (TresorOrdner fa = TresorOrdner.anlegen(new SafAblage(c.getContentResolver(), baum), "familienakte", pw); TresorOrdner wpp = TresorOrdner.oeffnen(new SafAblage(c.getContentResolver(), baum), "workflow-pdf-pro", pw)) {
            fa.heilenErlauben(); Uebergaben u = new Uebergaben(wpp);
            for (int i = 0; i < 3; i++) { Eintrag e = new Uebergaben(fa).senden("workflow-pdf-pro", "brief-" + i, "akte-" + i, "", i + ".pdf", "application/pdf", new ByteArrayInputStream(b)); assertArrayEquals(b, u.lesen(e.id)); u.quittieren(e.id, e.sha256); assertTrue(new Uebergaben(fa).bestaetigt("workflow-pdf-pro", e.id)); }
        }
        assertTrue(new File(w, "Tresorordner/fach-eingang-workflowpdf.json").isFile());
        for (String n : new File(w, "Tresorordner").list()) assertFalse(n, n.startsWith("neu-"));
        for (String n : w.list()) assertFalse(n, n.startsWith("neu-"));
        System.out.println("ANDROID7 ok");
    }
}
