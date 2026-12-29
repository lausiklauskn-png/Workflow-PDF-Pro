package de.familyprojekt.hintergrund;

import static org.junit.Assert.*;

import android.app.Instrumentation;
import android.content.Context;
import android.os.PowerManager;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import de.familyprojekt.workflowpdf.pro.MainActivity;
import java.lang.reflect.Field;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Lange Aufgaben halten den Prozessor wach, aber nie länger als nötig: frei nach dem Ende, nach „Anhalten“, nach einem Fehler beim Start
 *  des Dienstes und wenn das Fenster abgebaut wird. Und der Wachhalter hat immer eine Zeitgrenze. */
@RunWith(AndroidJUnit4.class)
public class HintergrundWachTest {
    private final Instrumentation probe = InstrumentationRegistry.getInstrumentation();
    private final Context ctx = probe.getTargetContext();

    private static boolean wach() {
        try { Field f = ProHintergrundDienst.class.getDeclaredField("wach"); f.setAccessible(true); PowerManager.WakeLock w = (PowerManager.WakeLock) f.get(null); return w != null && w.isHeld(); }
        catch (ReflectiveOperationException e) { throw new AssertionError(e); }
    }
    private boolean bald(boolean soll) { for (int i = 0; i < 100; i++) { probe.waitForIdleSync(); if (wach() == soll) return true; android.os.SystemClock.sleep(100); } return false; }
    private static PluginCall ruf(String was, String id) {
        JSObject a = new JSObject(); a.put("id", id); a.put("titel", "Probe");
        return new PluginCall(null, "ProHintergrund", PluginCall.CALLBACK_ID_DANGLING, was, a) { @Override public void resolve() { } @Override public void resolve(JSObject d) { } };
    }
    private static ProHintergrundPlugin plugin(ActivityScenario<MainActivity> szene) {
        CopyOnWriteArrayList<ProHintergrundPlugin> p = new CopyOnWriteArrayList<>();
        szene.onActivity(a -> p.add((ProHintergrundPlugin) a.getBridge().getPlugin("ProHintergrund").getInstance())); return p.get(0);
    }
    @After public void leer() { probe.runOnMainSync(HintergrundSchluss::fensterWeg); }

    @Test public void frei_nach_ende_und_nach_dem_abbau_des_fensters() {
        assertTrue("das Recht steht im Manifest", ProHintergrundDienst.wachHalten(ctx)); ProHintergrundDienst.schlafenLassen(); assertFalse(wach());
        ActivityScenario<MainActivity> szene = ActivityScenario.launch(MainActivity.class);
        ProHintergrundPlugin p = plugin(szene);
        p.beginnen(ruf("beginnen", "eins")); assertTrue("wach, solange etwas läuft", bald(true));
        p.beginnen(ruf("beginnen", "zwei")); p.ende(ruf("ende", "eins")); probe.waitForIdleSync(); assertTrue("die zweite Aufgabe läuft noch", wach());
        p.ende(ruf("ende", "zwei")); assertTrue("frei nach dem letzten Ende", bald(false));
        p.beginnen(ruf("beginnen", "drei")); assertTrue(bald(true));
        szene.close();   // Fenster weg, kein „ende“ kommt mehr
        assertTrue("frei, wenn das Fenster abgebaut ist", bald(false));
        probe.runOnMainSync(() -> assertTrue(ProHintergrundPlugin.AUFGABEN.isEmpty()));
    }
    @Test public void zeitgrenze() { assertTrue(ProHintergrundDienst.WACH_MS > 0 && ProHintergrundDienst.WACH_MS <= 30 * 60 * 1000L); }
}
