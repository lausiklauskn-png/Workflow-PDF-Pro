package de.familyprojekt.workflowpdf.pro;

import android.content.*;
import android.net.Uri;
import android.provider.DocumentsContract;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import de.familyprojekt.tresor.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * SafAblage am echten Android-Speicherzugriff (Testanbieter der App) mit gezählten Abfragen. Zeiten misst {@link NativeTresorMessungTest}.
 */
@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // ContentResolver.wrap
public class NativeTresorVerzeichnisTest {
    private static final String KENNWORT = "Erfundenes Kennwort 1", MARKEN = "Tresorordner/marken/workflow-pdf-pro", UEBERGABEN = "Eingang-WorkflowPDF/Uebergaben";
    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();

    private static Eintrag senden(TresorOrdner t, String id, byte[] b) throws IOException { return new Uebergaben(t).senden("workflow-pdf-pro", id, "akte-" + id, "", id + ".pdf", "application/pdf", new ByteArrayInputStream(b)); }

    @Test public void wenigeAbfragenUndNieDieFalscheDatei() throws Exception {
        String authority = context.getPackageName() + ".fixture.documents";
        context.getContentResolver().call(Uri.parse("content://" + authority), "fixture-reset", null, null);
        Uri baum = DocumentsContract.buildTreeDocumentUri(authority, "vaultA"); File wurzel = new File(context.getCacheDir(), "fixture-documents/vaultA");
        AbfragenZaehler z = new AbfragenZaehler(context.getContentResolver()); SafAblage a = new SafAblage(ContentResolver.wrap(z), baum);
        try (TresorOrdner fa = TresorOrdner.anlegen(a, "familienakte", KENNWORT); TresorOrdner wpp = TresorOrdner.oeffnen(new SafAblage(ContentResolver.wrap(z), baum), "workflow-pdf-pro", KENNWORT)) {
            byte[] b = "Erfundener Brief".getBytes(StandardCharsets.UTF_8); Eintrag e = senden(fa, "brief-1", b);
            a.ordner(MARKEN);
            for (int i = 0; i < 100; i++) { assertTrue(new File(wurzel, MARKEN + "/eingang-workflowpdf--alt" + i + ".json").createNewFile()); assertTrue(new File(wurzel, UEBERGABEN + "/alt" + i).mkdir()); }
            Uebergaben u = new Uebergaben(wpp);
            z.leer(); assertArrayEquals(b, u.lesen(e.id)); assertTrue("lesen: " + z.zeilen + " Zeilen in " + z.listen + " Listen", z.zeilen < 160);
            z.leer(); u.quittieren(e.id, e.sha256); assertTrue("quittieren: " + z.zeilen + " Zeilen in " + z.listen + " Listen", z.zeilen < 160);
            assertTrue(new Uebergaben(fa).bestaetigt("workflow-pdf-pro", e.id));
            // Neuer Stand über einen Zwischennamen; nach einem abgeschnittenen Stand geht es mit Hinweis weiter, die halbe Datei bleibt.
            File staende = new File(wurzel, "Tresorordner/verzeichnis/eingang-workflowpdf/familienakte"); senden(fa, "brief-2", b);
            for (String n : staende.list()) assertTrue(n, n.startsWith("v-"));
            String[] namen = staende.list(); java.util.Arrays.sort(namen); File neuester = new File(staende, namen[namen.length - 1]);
            try (RandomAccessFile r = new RandomAccessFile(neuester, "rw")) { r.setLength(r.length() / 2); }
            try { u.offen(); fail("abgeschnitten, aber still"); } catch (IOException erwartet) { assertEquals("TRESOR_BESCHAEDIGT", erwartet.getMessage()); }
            fa.heilenErlauben(); senden(fa, "brief-3", b); assertEquals("abgeschnitten", fa.hinweiseAbholen().get(0).get("art"));
            assertFalse(neuester.exists()); assertTrue(new File(staende, "beiseite-abgeschnitten-" + neuester.getName()).isFile());
            assertEquals("brief-1 ist quittiert, brief-2 ohne Eintrag", 1, u.offen().size()); senden(fa, "brief-2", b); assertEquals(2, u.offen().size());
            // Eine andere App legt mittendrin an, ersetzt und löscht.
            File fach = new File(wurzel, "Probe"); a.ordner("Probe");
            try (Ablage.Vorgang v = a.vorgang()) {
                assertFalse(a.gibtEs("Probe/x.bin")); try (FileOutputStream o = new FileOutputStream(new File(fach, "x.bin"))) { o.write(1); }
                assertTrue(a.gibtEs("Probe/x.bin")); try { a.neu("Probe/x.bin").close(); fail("überschrieben"); } catch (IOException erwartet) { assertEquals("TRESOR_DATEI_DA", erwartet.getMessage()); }
                assertArrayEquals(new byte[] {1}, a.lesen("Probe/x.bin", 9)); assertTrue(new File(fach, "x.bin").delete()); assertFalse(a.gibtEs("Probe/x.bin"));
                try { a.lesen("Probe/x.bin", 9); fail("gelöscht, aber gelesen"); } catch (IOException erwartet) { assertEquals("TRESOR_DATEI_FEHLT", erwartet.getMessage()); }
            }
        }
    }
}
