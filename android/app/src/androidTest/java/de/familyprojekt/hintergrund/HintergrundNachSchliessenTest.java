package de.familyprojekt.hintergrund;

import static org.junit.Assert.*;

import android.app.Instrumentation;
import android.util.Log;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import de.familyprojekt.workflowpdf.pro.MainActivity;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/** „beginnen“ steht noch in der Warteschlange, da geht die App zu (Absturz in BookLedgerPro, 29.12.2026: NullPointerException in vorrang). */
@RunWith(AndroidJUnit4.class)
public class HintergrundNachSchliessenTest {
    @Test public void beginnenNachDemSchliessenStuerztNichtAb() {
        Instrumentation probe = InstrumentationRegistry.getInstrumentation();
        AtomicReference<ProHintergrundPlugin> plugin = new AtomicReference<>(); AtomicReference<WebView> web = new AtomicReference<>();
        try (ActivityScenario<MainActivity> szene = ActivityScenario.launch(MainActivity.class)) {
            szene.onActivity(a -> { plugin.set((ProHintergrundPlugin) a.getBridge().getPlugin("ProHintergrund").getInstance()); web.set(a.getBridge().getWebView()); });
        }
        probe.waitForIdleSync();
        // Zur Einordnung: wirft die zerstörte WebView hier wirklich? Hängt von ihrer Fassung ab, darum nur im Protokoll.
        probe.runOnMainSync(() -> { try { web.get().setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false); Log.i("PBHINTERGRUND", "zerstörte WebView: kein Fehler"); } catch (RuntimeException e) { Log.i("PBHINTERGRUND", "zerstörte WebView: " + e); } });
        JSObject angaben = new JSObject(); angaben.put("id", "zu-spaet"); angaben.put("titel", "Probe");
        plugin.get().beginnen(new PluginCall(null, "ProHintergrund", "0", "beginnen", angaben));
        AtomicReference<Boolean> angemeldet = new AtomicReference<>();
        probe.runOnMainSync(() -> { angemeldet.set(ProHintergrundPlugin.AUFGABEN.containsKey("zu-spaet")); plugin.get().vorrang(true); plugin.get().vorrang(false); });
        assertFalse("nach dem Schließen wird keine Aufgabe mehr angemeldet", angemeldet.get());
    }
}
