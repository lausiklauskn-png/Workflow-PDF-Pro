package de.familyprojekt.workflowpdf.pro;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.Intent;
import android.util.Log;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Das Fenster lässt die Bildschirmtastatur, wie sie ist (stateUnchanged im Manifest): sonst schließt Android sie nach einem Umbau, wenn das Fenster den Fokus neu
 * bekommt, bevor die Web-Ansicht ihr Feld wieder gemeldet hat (HIDE_UNSPECIFIED_WINDOW, API 31). Die Kehrseite prüft diese Probe: Kommt man aus einer anderen
 * App, in der die Tastatur offen war, darf sie hier nicht ungefragt offen stehen.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeTastaturRueckwegTest {
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice g = UiDevice.getInstance(instr);
    private MainActivity app;

    private String sh(String b) throws Exception { return g.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch fertig = new CountDownLatch(1); AtomicReference<String> wert = new AtomicReference<>();
        instr.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { wert.set(r); fertig.countDown(); }));
        assertTrue("WebView antwortet nicht", fertig.await(15, TimeUnit.SECONDS)); return wert.get();
    }
    private void warte(String code, int sekunden) throws Exception { long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(sekunden); while (!"true".equals(js(code))) { assertTrue("Zeit abgelaufen: " + code, System.nanoTime() < ende); Thread.sleep(150); } }
    private boolean offen() {
        AtomicReference<Boolean> da = new AtomicReference<>(false);
        instr.runOnMainSync(() -> { WindowInsetsCompat i = ViewCompat.getRootWindowInsets(app.getWindow().getDecorView()); da.set(i != null && i.isVisible(WindowInsetsCompat.Type.ime())); }); return da.get();
    }
    private boolean tastaturDa() throws Exception { return sh("dumpsys input_method").contains("mInputShown=true"); }

    @Before public void tastaturWaehlen() throws Exception {
        sh("settings put secure show_ime_with_hard_keyboard 1"); String t = instr.getContext().getPackageName() + "/" + ProbeTastatur.KENNUNG; sh("ime enable " + t); sh("ime set " + t);
        for (int i = 0; i < 50 && !t.equals(sh("settings get secure default_input_method")); i++) Thread.sleep(100);
        assertEquals("Prüf-Tastatur nicht gewählt", t, sh("settings get secure default_input_method")); Thread.sleep(800);
    }
    @After public void zurueck() throws Exception { sh("input keyevent KEYCODE_HOME"); sh("ime reset"); }

    /** Andere App mit offener Tastatur nach vorn. Steht die Tastatur dort nicht, prüfte der Fall nichts: dann rot. */
    private void nachbar() throws Exception {
        sh("am start -W -n " + instr.getContext().getPackageName() + "/" + ProbeNachbar.class.getName());
        for (int i = 0; i < 80 && !tastaturDa(); i++) Thread.sleep(100); assertTrue("Beim Nachbarn ist die Tastatur nicht offen", tastaturDa()); Thread.sleep(700);
    }
    private void bereit(ActivityScenario<MainActivity> s) throws Exception { s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.WPPCopilot&&window.WPPDokument)", 90); }
    private void nachVorn() {
        android.app.ActivityManager m = (android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE); int t = app.getTaskId();
        m.getAppTasks().stream().filter(a -> a.getTaskInfo().taskId == t).findFirst().orElseThrow().moveToFront();
    }
    /** Unser Fenster ist vorn, hat kein Textfeld, und die Tastatur ist zu und bleibt es. */
    private void zu(String wann) throws Exception {
        for (int i = 0; i < 100; i++) { AtomicReference<Boolean> f = new AtomicReference<>(false); instr.runOnMainSync(() -> f.set(app.hasWindowFocus())); if (f.get()) break; Thread.sleep(100); }
        assertEquals(wann + ": ein Textfeld ist aktiv, der Fall passt nicht", "false", js("['INPUT','TEXTAREA'].includes(document.activeElement?.tagName)||!!document.activeElement?.isContentEditable"));
        long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(4); while (offen() && System.nanoTime() < ende) Thread.sleep(100); assertFalse(wann + ": Tastatur steht ungefragt offen", offen());
        Thread.sleep(1500); assertFalse(wann + ": Tastatur geht von selbst wieder auf", offen()); Log.i("WFP-Geraete", "RUECKWEG " + wann + ": Tastatur zu");
    }

    @Test public void frischerStartAusEinerAppMitOffenerTastatur() throws Exception {
        nachbar(); try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { s.onActivity(a -> app = a); zu("gleich nach dem Start"); bereit(s); zu("App bereit"); }
    }
    @Test public void zurueckAusEinerAppMitOffenerTastaturOhneTextfeld() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { bereit(s); for (int i = 0; i < 3; i++) { nachbar(); nachVorn(); zu("Wechsel " + (i + 1)); } }
    }
    @Test public void zurueckAusDerAuswahlVonAndroid() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            bereit(s); nachbar(); nachVorn(); zu("vor der Auswahl");
            instr.runOnMainSync(() -> app.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Erfunden"), "Probe")));
            long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(15); AtomicReference<Boolean> f = new AtomicReference<>(true); while (f.get() && System.nanoTime() < ende) { Thread.sleep(100); instr.runOnMainSync(() -> f.set(app.hasWindowFocus())); }
            assertFalse("Auswahl kommt nicht", f.get()); Thread.sleep(1500); g.pressBack(); zu("aus der Auswahl zurück");
        }
    }
}
