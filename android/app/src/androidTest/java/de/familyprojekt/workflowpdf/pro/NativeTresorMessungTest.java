package de.familyprojekt.workflowpdf.pro;

import android.app.Instrumentation;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.provider.DocumentsContract;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.*;
import de.familyprojekt.tresor.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Nur auf Zuruf („-e tresorMessung 100,600,1200“, tools/native/run-tresor-messung.sh): Zeiten und Abfragen an Androids eigenem Gerätespeicher. */
@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // ContentResolver.wrap
@Messlauf
public class NativeTresorMessungTest {
    private static final String KENNWORT = "Erfundenes Kennwort 1", MARKEN = "Tresorordner/marken/workflow-pdf-pro", UEBERGABEN = "Eingang-WorkflowPDF/Uebergaben";
    private final Instrumentation inst = InstrumentationRegistry.getInstrumentation();
    private final Context context = inst.getTargetContext();

    private static Eintrag erfunden(int i) {
        Eintrag e = new Eintrag(); e.id = UUID.randomUUID().toString(); e.name = "Erfundener Brief " + i + ".pdf"; e.art = "application/pdf"; e.groesse = 1000; e.schreiber = "familienakte";
        e.verschluesselung = "fpt1"; e.sha256 = "0".repeat(64); e.verweis = "Uebergaben/alt" + i + "/" + e.id + ".fpt";
        e.auszug = "{\"vertrag\":\"" + Uebergaben.VERTRAG + "\",\"id\":\"alt" + i + "\",\"quelle\":\"familienakte\",\"ziel\":\"workflow-pdf-pro\",\"dokumentId\":\"akte-" + i + "\"}";
        return e;
    }
    private static Eintrag senden(TresorOrdner t, String id, byte[] b) throws IOException { return new Uebergaben(t).senden("workflow-pdf-pro", id, "akte-" + id, "", id + ".pdf", "application/pdf", new ByteArrayInputStream(b)); }

    private String shell(String befehl) throws IOException {
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(inst.getUiAutomation().executeShellCommand(befehl)); ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] p = new byte[4096]; int n; while ((n = in.read(p)) != -1) o.write(p, 0, n); return o.toString("UTF-8");
        }
    }
    private void melde(String zeile) { Bundle b = new Bundle(); b.putString("mess", zeile); inst.sendStatus(0, b); }
    private Uri ordnerWaehlen(String name) throws Exception {
        Uri start = DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Documents/" + name);
        AtomicReference<Uri> wahl = new AtomicReference<>(); UiDevice geraet = UiDevice.getInstance(inst);
        ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class);
        s.onActivity(m -> m.getActivityResultRegistry().register("tresor-messung", new ActivityResultContracts.OpenDocumentTree(), wahl::set).launch(start));
        UiObject2 nehmen = geraet.wait(Until.findObject(By.res("android:id/button1").enabled(true)), 40000); assertNotNull("Ordnerwahl fehlt", nehmen); nehmen.click();
        UiObject2 ja = geraet.wait(Until.findObject(By.text(Pattern.compile("(?i)allow|zulassen"))), 20000); assertNotNull("Erlauben fehlt", ja); ja.click();
        long ende = SystemClock.uptimeMillis() + 20000; while (wahl.get() == null && SystemClock.uptimeMillis() < ende) Thread.sleep(100);
        assertNotNull("kein Ordner gewählt", wahl.get());
        context.getContentResolver().takePersistableUriPermission(wahl.get(), Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        return wahl.get();
    }
    private interface Schritt { void tu(int i) throws Exception; }
    private void messen(String fassung, int n, String was, AbfragenZaehler z, int mal, Schritt s) throws Exception {
        long[] t = new long[mal]; int listen = 0, zeilen = 0, einzeln = 0, sonst = 0;
        for (int i = 0; i < mal; i++) { z.leer(); long a = System.nanoTime(); s.tu(i); t[i] = System.nanoTime() - a; listen += z.listen; zeilen += z.zeilen; einzeln += z.einzeln; sonst += z.sonst; }
        Arrays.sort(t);
        melde(String.format(Locale.ROOT, "%s | %d | %s | %d ms (%d bis %d) | %.1f Listen | %d Zeilen | %.1f einzeln | %.1f Ort/Öffnen/Anlegen", fassung, n, was, t[mal / 2] / 1000000, t[0] / 1000000, t[mal - 1] / 1000000, listen / (double) mal, zeilen / mal, einzeln / (double) mal, sonst / (double) mal));
    }
    @Test public void messung() throws Exception {
        Bundle arg = InstrumentationRegistry.getArguments(); Assume.assumeTrue(arg.containsKey("tresorMessung"));
        String fassung = arg.getString("fassung", "?"); int mal = 9;
        for (String g : arg.getString("tresorMessung").split(",")) {
            int n = Integer.parseInt(g); String name = "Mess-" + fassung + "-" + n, pfad = "/sdcard/Documents/" + name;
            shell("rm -rf " + pfad); shell("mkdir -p " + pfad);
            AbfragenZaehler z = new AbfragenZaehler(context.getContentResolver()); ContentResolver r = ContentResolver.wrap(z); Uri baum = ordnerWaehlen(name);
            SafAblage fuerFa = new SafAblage(r, baum);
            try (TresorOrdner fa = TresorOrdner.anlegen(fuerFa, "familienakte", KENNWORT); TresorOrdner wpp = TresorOrdner.oeffnen(new SafAblage(r, baum), "workflow-pdf-pro", KENNWORT)) {
                byte[] b = new byte[200000]; new Random(7).nextBytes(b); List<Eintrag> briefe = new ArrayList<>(); String slug = Uebergaben.eingang("workflow-pdf-pro").slug;
                for (int i = 0; i < mal; i++) briefe.add(senden(fa, "brief-" + i, b));
                fuerFa.ordner(MARKEN); fuerFa.ordner("Flach");
                shell("sh /data/local/tmp/tresor-fuellen.sh " + pfad + " " + n);
                assertTrue("Ordner nicht gefüllt", fuerFa.liste(MARKEN).size() >= n && fuerFa.liste("Flach").size() >= n && fuerFa.liste(UEBERGABEN).size() >= n);
                List<Eintrag> alle = new ArrayList<>(fa.eigenesVerzeichnis(slug)); for (int i = alle.size(); i < n; i++) alle.add(erfunden(i)); fa.verzeichnisSchreiben(slug, alle);
                Uebergaben u = new Uebergaben(wpp); SafAblage flach = new SafAblage(r, baum);
                u.offen(); // warm
                try { // Umbenennen am echten Gerätespeicher (die Fassung „vorher“ kennt es noch nicht)
                    java.lang.reflect.Method um = SafAblage.class.getMethod("umbenennen", String.class, String.class);
                    fuerFa.neu("Flach/neu-probe.fpt").close(); Object r1 = um.invoke(fuerFa, "Flach/neu-probe.fpt", "v-probe.fpt");
                    boolean gut = Boolean.TRUE.equals(r1) && fuerFa.gibtEs("Flach/v-probe.fpt") && !fuerFa.gibtEs("Flach/neu-probe.fpt");
                    melde(fassung + " | " + n + " | Umbenennen am Gerätespeicher: " + (gut ? "geht" : "GEHT NICHT")); assertTrue("Umbenennen", gut); fuerFa.loeschen("Flach/v-probe.fpt");
                    for (String s : fuerFa.liste("Tresorordner/verzeichnis/" + slug + "/familienakte")) assertTrue(s, s.startsWith("v-"));
                } catch (NoSuchMethodException aeltereFassung) { }
                messen(fassung, n, "Datei lesen", z, mal, i -> flach.lesen("Flach/d" + (i + 1) + ".json", 100));
                messen(fassung, n, "Datei anlegen", z, mal, i -> flach.neu("Flach/neu" + i + ".json").close());
                messen(fassung, n, "Eingang ansehen", z, mal, i -> u.offen());
                messen(fassung, n, "nur Verzeichnis", z, mal, i -> wpp.verzeichnis(slug));
                messen(fassung, n, "Brief lesen", z, mal, i -> assertArrayEquals(b, u.lesen(briefe.get(i).id)));
                messen(fassung, n, "Brief abhaken", z, mal, i -> u.quittieren(briefe.get(i).id, briefe.get(i).sha256));
                messen(fassung, n, "Brief senden", z, mal, i -> senden(fa, "neu-" + i, b));
                for (Eintrag e : briefe) assertTrue(new Uebergaben(fa).bestaetigt("workflow-pdf-pro", e.id));
            }
            shell("rm -rf " + pfad);
        }
    }
}
