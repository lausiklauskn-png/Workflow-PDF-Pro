package de.familyprojekt.workflowpdf.pro;

import android.util.Log;
import android.view.inputmethod.InputMethodManager;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import de.familyprojekt.fenster.TastaturHilfe;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Tastatur-Hilfe am nachgestellten Fehler: Die WebView kann Android den Tipp ins Textfeld nicht melden (KrankRunner). Mit Hilfe kommt der Buchstabe nach
 * dem ersten Tipp an, ohne nicht (sonst wäre der Fehler nicht nachgestellt und die Probe sagte nichts). Auf der Seite selbst und in einem Rahmen (iframe).
 * Braucht KrankRunner als Starter, darum nicht in der normalen Reihe: tools/native/run-tastatur-hilfe.sh.
 */
@RunWith(AndroidJUnit4.class)
@Messlauf
public final class NativeTastaturHilfeTest {
    private static final String SEITE = "document.getElementById('th-feld')", RAHMEN = "document.getElementById('th-rahmen').contentDocument.getElementById('th-feld')";
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation();
    private final UiDevice g = UiDevice.getInstance(in);
    private MainActivity app;

    private String sh(String b) throws Exception { return g.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>();
        in.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); }));
        assertTrue("WebView antwortet nicht", f.await(60, TimeUnit.SECONDS)); return w.get();
    }
    private boolean bis(String code, int s) throws Exception {
        long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(s);
        do { if ("true".equals(js(code))) return true; Thread.sleep(150); } while (System.nanoTime() < ende);
        return false;
    }
    private boolean offen() { boolean[] b = new boolean[1]; in.runOnMainSync(() -> { WindowInsetsCompat i = ViewCompat.getRootWindowInsets(app.getWindow().getDecorView()); b[0] = i != null && i.isVisible(WindowInsetsCompat.Type.ime()); }); return b[0]; }
    private boolean verbunden() { boolean[] b = new boolean[1]; in.runOnMainSync(() -> b[0] = ((InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).isAcceptingText()); return b[0]; }

    @Before public void pruefTastatur() throws Exception {
        assertTrue("Starter ist nicht KrankRunner", in instanceof KrankRunner); String t = in.getContext().getPackageName() + "/" + ProbeTastatur.KENNUNG;
        sh("settings put secure show_ime_with_hard_keyboard 1"); sh("ime enable " + t); sh("ime set " + t);
        for (int i = 0; i < 50 && !t.equals(sh("settings get secure default_input_method")); i++) Thread.sleep(100);
        assertEquals("Prüf-Tastatur nicht gewählt", t, sh("settings get secure default_input_method")); Thread.sleep(800);
    }
    @After public void zurueck() throws Exception { KrankRunner.krank = false; TastaturHilfe.modus = TastaturHilfe.KRANK; sh("ime reset"); }

    /** Ein Tipp ins Feld, danach ein Buchstabe der Prüf-Tastatur. Kommt er an? */
    private boolean tippUndBuchstabe(boolean imRahmen, boolean krank, boolean hilfe) throws Exception {
        TastaturHilfe.modus = hilfe ? TastaturHilfe.KRANK : TastaturHilfe.AUS; TastaturHilfe.erneuert = 0; TastaturHilfe.gezeigt = 0;
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); assertTrue("App nicht bereit", bis("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90));
            js("(()=>{const feld=(d,o)=>{const n=d.createElement('textarea');n.id='th-feld';n.style.cssText=o+'width:200px;height:44px;font-size:18px';d.body.append(n)};"
                + (imRahmen ? "const r=document.createElement('iframe');r.id='th-rahmen';r.style.cssText='position:fixed;left:20px;top:40px;width:300px;height:170px;border:12px solid #888;z-index:99999;background:#fff';document.body.append(r);feld(r.contentDocument,'position:absolute;left:40px;top:90px;')"
                            : "feld(document,'position:fixed;left:40px;top:60px;z-index:99999;')") + "})();true");
            Thread.sleep(1500); String feld = imRahmen ? RAHMEN : SEITE; assertEquals("Feld fehlt", "true", js("Boolean(" + feld + ")"));
            String[] p = js("(()=>{const r=" + feld + ".getBoundingClientRect(),f=document.getElementById('th-rahmen'),q=f?f.getBoundingClientRect():{left:0,top:0},k=f?f.clientLeft:0;"
                + "return (q.left+k+r.left+r.width/2)*devicePixelRatio+','+(q.top+k+r.top+r.height/2)*devicePixelRatio})()").replace("\"", "").split(",");
            int[] o = new int[2]; in.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); int vorher = KrankRunner.verweigert;
            KrankRunner.krank = krank;
            try { sh("input tap " + (o[0] + Math.round(Float.parseFloat(p[0]))) + " " + (o[1] + Math.round(Float.parseFloat(p[1])))); Thread.sleep(400); } finally { KrankRunner.krank = false; }   // danach ist der Dienst wieder da, die Meldung aber verpasst
            Thread.sleep(3500); assertEquals("Der Tipp hat das Feld nicht getroffen", "\"th-feld\"", js("(" + feld + ").ownerDocument.activeElement.id")); if (krank) assertTrue("Fehler nicht nachgestellt", KrankRunner.verweigert > vorher);
            boolean v = verbunden(), auf = offen(); sh("am broadcast -a " + ProbeTastatur.TIPPEN + " --es t A"); boolean da = bis("(" + feld + ").value==='A'", 10);
            Log.i("WFP-Geraete", "FALL " + (imRahmen ? "Rahmen" : "Seite") + (krank ? " krank" : " gesund") + " Hilfe " + (hilfe ? "an" : "aus") + ": verbunden=" + v + " offen=" + auf + " Buchstabe " + (da ? "da" : "FEHLT") + " erneuert=" + TastaturHilfe.erneuert + " gezeigt=" + TastaturHilfe.gezeigt);
            return da;
        }
    }
    private void beweise(boolean imRahmen) throws Exception {
        assertFalse("ohne Hilfe kommt der Buchstabe an: Fehler nicht nachgestellt", tippUndBuchstabe(imRahmen, true, false));
        assertTrue("mit Hilfe fehlt der Buchstabe", tippUndBuchstabe(imRahmen, true, true)); assertTrue("Hilfe hat nicht eingegriffen", TastaturHilfe.erneuert > 0);
        assertTrue("gesund fehlt der Buchstabe", tippUndBuchstabe(imRahmen, false, true)); assertEquals("gesunde Verbindung neu gestartet", 0, TastaturHilfe.erneuert);
    }
    @Test public void feldAufDerSeite() throws Exception { beweise(false); }
    @Test public void feldImRahmen() throws Exception { beweise(true); }
}
