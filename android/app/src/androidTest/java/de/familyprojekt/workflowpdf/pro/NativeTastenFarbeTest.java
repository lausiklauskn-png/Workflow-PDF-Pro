package de.familyprojekt.workflowpdf.pro;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Rect;
import android.os.Build;
import android.util.Log;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** Sind die drei Tasten zu sehen? Farbe der echten Knöpfe gegen den Grund daneben, so wie die App sie zeigt; hell und dunkel, beim Start und im Betrieb. */
@RunWith(AndroidJUnit4.class)
public final class NativeTastenFarbeTest {
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final UiDevice g = UiDevice.getInstance(in); private final List<String> maengel = new ArrayList<>();
    private static double l(int c) { double[] f = {Color.red(c) / 255d, Color.green(c) / 255d, Color.blue(c) / 255d}; for (int i = 0; i < 3; i++) f[i] = f[i] <= .03928 ? f[i] / 12.92 : Math.pow((f[i] + .055) / 1.055, 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }
    private void messen(String wo) throws Exception {
        Thread.sleep(2500); Bitmap b = in.getUiAutomation().takeScreenshot().copy(Bitmap.Config.ARGB_8888, false); List<Rect> k = new ArrayList<>();
        for (UiObject2 u : g.findObjects(By.res(Pattern.compile(".*:id/(back|home|recent_apps)")))) if (!String.valueOf(u.getApplicationPackage()).startsWith("de.familyprojekt")) k.add(u.getVisibleBounds());
        double schlecht = 99; StringBuilder t = new StringBuilder();
        for (Rect r : k) { Map<Integer, Integer> z = new HashMap<>(); for (int y = Math.max(0, r.top); y < Math.min(b.getHeight(), r.bottom); y++) for (int x = Math.max(0, r.left); x < Math.min(b.getWidth(), r.right); x++) z.merge(b.getPixel(x, y), 1, Integer::sum);
            int grund = 0, viel = 0; for (Map.Entry<Integer, Integer> e : z.entrySet()) if (e.getValue() > viel) { viel = e.getValue(); grund = e.getKey(); }
            double best = 1; int taste = grund; for (Map.Entry<Integer, Integer> e : z.entrySet()) if (e.getValue() >= 40) { double q = (Math.max(l(e.getKey()), l(grund)) + .05) / (Math.min(l(e.getKey()), l(grund)) + .05); if (q > best) { best = q; taste = e.getKey(); } }
            schlecht = Math.min(schlecht, best); t.append(String.format(java.util.Locale.ROOT, " #%06X auf #%06X %.1f", taste & 0xFFFFFF, grund & 0xFFFFFF, best)); }
        String oben = String.format("#%06X", b.getPixel(b.getWidth() * 3 / 10, 6) & 0xFFFFFF);
        Log.i("WFP-Geraete", "FARBE API" + Build.VERSION.SDK_INT + " · " + wo + " · " + k.size() + " Knöpfe" + t + " · Streifen oben " + oben + (k.isEmpty() ? " · unten " + String.format("#%06X", b.getPixel(4, b.getHeight() - 6) & 0xFFFFFF) : ""));
        if (!wo.contains("Gesten") && (k.size() != 3 || schlecht < 3)) maengel.add(wo + ": " + k.size() + " Knöpfe, Kontrast " + schlecht);
        File ordner = new File(in.getTargetContext().getFilesDir(), "tasten"); ordner.mkdirs(); try (FileOutputStream o = new FileOutputStream(new File(ordner, "farbe-" + wo.replaceAll("[^A-Za-z0-9]+", "-") + ".png"))) { Bitmap.createScaledBitmap(b, b.getWidth() * 3 / 10, b.getHeight() * 3 / 10, true).compress(Bitmap.CompressFormat.PNG, 90, o); }
    }
    @Test public void tastenZuSehen() throws Exception {
        Assume.assumeTrue("nur im Messlauf", InstrumentationRegistry.getArguments().getString("stand") != null); g.setOrientationNatural();
        g.executeShellCommand("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton"); g.executeShellCommand("cmd uimode night no"); Thread.sleep(3500);
        try {
            try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { Thread.sleep(7000); messen("hell Start"); g.executeShellCommand("cmd uimode night yes"); messen("dunkel im Betrieb"); g.setOrientationLeft(); messen("dunkel quer"); g.setOrientationNatural(); messen("dunkel wieder hoch"); g.executeShellCommand("cmd uimode night no"); messen("hell im Betrieb"); }
            g.executeShellCommand("cmd uimode night yes"); Thread.sleep(2000);
            try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { Thread.sleep(7000); messen("dunkel Start"); s.recreate(); Thread.sleep(6000); messen("dunkel neu erzeugt"); g.executeShellCommand("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural"); Thread.sleep(3000); messen("dunkel Gesten"); }
        } finally { g.executeShellCommand("cmd uimode night no"); g.executeShellCommand("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton"); g.setOrientationNatural(); g.unfreezeRotation(); }
        assertTrue(maengel.toString(), maengel.isEmpty());
    }
}
