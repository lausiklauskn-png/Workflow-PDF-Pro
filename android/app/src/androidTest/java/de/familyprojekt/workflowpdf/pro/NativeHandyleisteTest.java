package de.familyprojekt.workflowpdf.pro;

import android.graphics.Bitmap;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Klaus' Handy, 1.0.31 (22.12.2026): die Unterleiste „Ausfüllen“ lag unter den Handy-Tasten. Die WebView muss ganz neben
 * Tasten, Wischleiste, Statusleiste und Aussparung liegen, gleich welche WebView-Fassung läuft (der Fehler trat ab WebView 140 auf).
 * Drei-Tasten-Leiste vorher einschalten: adb shell cmd overlay enable com.android.internal.systemui.navbar.threebutton
 * Bild der offenen Unterleiste: files/handyleiste.png (holt run-connected.sh ab).
 */
@RunWith(AndroidJUnit4.class)
public final class NativeHandyleisteTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1); AtomicReference<String> value = new AtomicReference<>();
        scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(script, result -> { value.set(result); done.countDown(); }));
        assertTrue(done.await(10, TimeUnit.SECONDS)); return value.get();
    }
    private void await(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(60);
        while (System.nanoTime() < deadline) { if ("true".equals(evaluate(scenario, script))) return; Thread.sleep(200); }
        fail("Timed out: " + script);
    }
    @Test public void seiteLiegtNieUnterDenHandyTasten() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            await(scenario, "Boolean(window.__wfpdf && window.PDFLib && window.WPPDokument)");
            evaluate(scenario, "(async()=>{const p=await PDFLib.PDFDocument.create();p.addPage([595,842]);await __wfpdf.importDateien([new File([await p.save()],'Musterbrief Handyleiste.pdf',{type:'application/pdf'})],null,{});const d=__wfpdf.S.docs.find(x=>/Handyleiste/.test(x.name));window.__hl=d.id;await __wfpdf.oeffneDok(d.id);})().catch(e=>window.__hlFehler=String(e));true");
            await(scenario, "Boolean(window.__hlFehler) || Boolean(document.querySelector('#seiten .seite canvas') && document.querySelector('#wppWzLeiste:not([hidden]) [data-gruppe=ausfuellen]'))");
            assertEquals("null", evaluate(scenario, "window.__hlFehler || null"));
            evaluate(scenario, "document.querySelector('#wppWzLeiste [data-gruppe=ausfuellen]').click();true");
            await(scenario, "Boolean(document.getElementById('wppUnter'))");
            Thread.sleep(1500);
            Bitmap bild = InstrumentationRegistry.getInstrumentation().getUiAutomation().takeScreenshot();
            if (bild != null) try (FileOutputStream out = new FileOutputStream(new File(InstrumentationRegistry.getInstrumentation().getTargetContext().getFilesDir(), "handyleiste.png"))) { bild.compress(Bitmap.CompressFormat.PNG, 100, out); }
            String fassung = evaluate(scenario, "(navigator.userAgent.match(/Chrome\\/(\\d+)/)||[])[1]");
            AtomicReference<String> lage = new AtomicReference<>(); AtomicReference<Boolean> frei = new AtomicReference<>(false);
            scenario.onActivity(a -> {
                View web = a.getBridge().getWebView(), fenster = a.getWindow().getDecorView(); int[] ort = new int[2]; web.getLocationInWindow(ort);
                WindowInsetsCompat w = ViewCompat.getRootWindowInsets(fenster);
                Insets r = w == null ? Insets.NONE : w.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                int rechts = ort[0] + web.getWidth(), unten = ort[1] + web.getHeight();
                lage.set("WebView " + ort[0] + "," + ort[1] + "–" + rechts + "," + unten + " im Fenster " + fenster.getWidth() + "×" + fenster.getHeight() + ", Ränder " + r);
                frei.set(ort[0] >= r.left && ort[1] >= r.top && rechts <= fenster.getWidth() - r.right && unten <= fenster.getHeight() - r.bottom);
            });
            assertTrue("Seite liegt unter einer Leiste (WebView " + fassung + "): " + lage.get(), frei.get());
            assertEquals("Unterleiste ganz im Bild", "true", evaluate(scenario, "document.getElementById('wppUnter').getBoundingClientRect().bottom <= innerHeight"));
            // Aufräumen: das erfundene Dokument wieder entfernen, andere Proben zählen die Bibliothek
            evaluate(scenario, "window.__hlWeg=false;(async()=>{document.getElementById('edZurueck').click();await new Promise(r=>setTimeout(r,800));await WFP.DB.del('docs',window.__hl);await WFP.DB.del('files',window.__hl);window.__hlWeg=true;})().catch(e=>window.__hlWeg=String(e));true");
            await(scenario, "window.__hlWeg !== false");
        }
    }
}
