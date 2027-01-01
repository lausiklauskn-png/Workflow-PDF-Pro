package de.familyprojekt.workflowpdf.pro;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Video-Handbuch (01.01.2027): In der echten WebView läuft der Abspieler der Videoseite im kleinen Fenster, obwohl die App-Seite COEP trägt; die App bleibt stehen.
 *  Braucht Internet im Emulator. Ohne Netz prüft sie, was dann gelten muss: eine Meldung mit „Im Browser öffnen“, die App bleibt stehen. Welcher Weg lief, steht im Protokoll (VideoHandbuch). */
@RunWith(AndroidJUnit4.class)
public final class NativeVideoHandbuchTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String script) throws Exception {
        CountDownLatch done = new CountDownLatch(1); AtomicReference<String> value = new AtomicReference<>();
        scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(script, result -> { value.set(result); done.countDown(); }));
        assertTrue(done.await(10, TimeUnit.SECONDS)); return value.get();
    }
    private boolean bis(ActivityScenario<MainActivity> scenario, String script, int sekunden) throws Exception {
        long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(sekunden);
        while (System.nanoTime() < ende) { if ("true".equals(evaluate(scenario, script))) return true; Thread.sleep(200); }
        return false;
    }
    @Test public void abspielerLaeuftImKleinenFenster() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            assertTrue(bis(scenario, "Boolean(window.__wfpdf && window.WPPVideoHandbuch && document.getElementById('wppVideoKamera'))", 60));
            evaluate(scenario, "window.__netz=0;fetch(FPVideoHandbuch.BASIS+'videos.json').then(r=>window.__netz=r.ok?1:2,()=>window.__netz=2);true");
            bis(scenario, "window.__netz>0", 30);
            boolean netz = "1".equals(evaluate(scenario, "window.__netz"));
            android.util.Log.i("VideoHandbuch", netz ? "geprüft mit der echten Videoseite" : "geprüft ohne Internet");
            String da = evaluate(scenario, "'credentialless' in HTMLIFrameElement.prototype");
            evaluate(scenario, "void WPPVideoHandbuch.V.auf(['bibliothek'],true);true");
            assertTrue("Fenster geht auf", bis(scenario, "Boolean(document.querySelector('.fpv-fenster .fpv-rahmen, .fpv-fenster .fpv-meldung a'))", 30));
            // Kennt die WebView „credentialless“ nicht, steht dort nur „Im Browser öffnen“; sonst muss der Rahmen wirklich auf der fremden Seite stehen
            if (!netz) assertTrue("ohne Internet steht eine Meldung da", bis(scenario, "Boolean(document.querySelector('.fpv-fenster .fpv-meldung a'))", 30));
            else if ("true".equals(da)) assertTrue("Rahmen steht noch leer: die Videoseite wurde blockiert", bis(scenario, "(()=>{const r=document.querySelector('.fpv-rahmen');return Boolean(r)&&r.contentDocument===null;})()", 30));
            // „bereit“ meldet die Videoseite erst, wenn ihr eigener Service Worker im fremden Rahmen läuft und das Video spielen kann
            if (netz && "true".equals(da)) {
                boolean bereit = bis(scenario, "document.querySelector('.fpv-rahmen')?.dataset.bereit===''", 60);
                android.util.Log.i("VideoHandbuch", (bereit ? "bereit" : "NICHT bereit") + ", Hinweis: " + evaluate(scenario, "document.querySelector('.fpv-hinweis')?.textContent||''") + ", " + evaluate(scenario, "navigator.userAgent"));
                assertTrue("Die Videoseite meldet im Rahmen nie „bereit“: das Video kann hier nicht spielen", bereit);
            } else android.util.Log.i("VideoHandbuch", "kein Rahmen möglich, netz=" + netz + " credentialless=" + da + " " + evaluate(scenario, "navigator.userAgent"));
            assertEquals("\"localhost\"", evaluate(scenario, "location.hostname"));
            assertEquals("true", evaluate(scenario, "WFPNativeNavigation.back()"));
            assertEquals("null", evaluate(scenario, "document.querySelector('.fpv-fenster')"));
        }
    }
}
