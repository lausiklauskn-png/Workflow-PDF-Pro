package de.familyprojekt.workflowpdf.pro;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.util.Log;
import androidx.core.view.WindowCompat;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Welche Farbe geben hell/dunkel verlangte Symbole den drei Tasten, je Streifenfarbe und Systemthema? Nur Messung. */
@RunWith(AndroidJUnit4.class)
public final class NativeTastenFarbeTest {
    private static double l(int c) { double[] f = {Color.red(c) / 255d, Color.green(c) / 255d, Color.blue(c) / 255d}; for (int i = 0; i < 3; i++) f[i] = f[i] <= .03928 ? f[i] / 12.92 : Math.pow((f[i] + .055) / 1.055, 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }
    @Test public void farben() throws Exception {
        Assume.assumeTrue("nur im Messlauf", InstrumentationRegistry.getArguments().getString("stand") != null);
        android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation(); UiDevice g = UiDevice.getInstance(in); File ordner = new File(in.getTargetContext().getFilesDir(), "tasten"); ordner.mkdirs();
        g.executeShellCommand("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton"); Thread.sleep(3000);
        try { for (String nacht : new String[]{"no", "yes"}) {
            g.executeShellCommand("cmd uimode night " + nacht); Thread.sleep(2000);
            try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { Thread.sleep(7000);
                for (int grund : new int[]{0xFFF4F5F8, 0xFF1B1C20}) for (boolean dunkleSymbole : new boolean[]{true, false}) {
                    s.onActivity(a -> { a.getWindow().getDecorView().setBackgroundColor(grund); a.getWindow().setNavigationBarColor(grund); WindowCompat.getInsetsController(a.getWindow(), a.getWindow().getDecorView()).setAppearanceLightNavigationBars(dunkleSymbole); });
                    Thread.sleep(2000); Bitmap b = in.getUiAutomation().takeScreenshot().copy(Bitmap.Config.ARGB_8888, false); int w = b.getWidth(), h = b.getHeight(), hoehe = 60; List<Integer> alle = new ArrayList<>();
                    for (int y = h - hoehe; y < h - 20; y++) for (int x = 0; x < w; x += 1) alle.add(b.getPixel(x, y));
                    int hinten = b.getPixel(4, h - hoehe); double lh = l(hinten); int taste = hinten; double best = 1; java.util.Map<Integer, Integer> zahl = new java.util.HashMap<>(); for (int c : alle) zahl.merge(c, 1, Integer::sum);
                    for (java.util.Map.Entry<Integer, Integer> e : zahl.entrySet()) if (e.getValue() >= 60) { double k = (Math.max(l(e.getKey()), lh) + .05) / (Math.min(l(e.getKey()), lh) + .05); if (k > best) { best = k; taste = e.getKey(); } }
                    Log.i("WFP-Geraete", String.format(java.util.Locale.ROOT, "FARBE API%d · System %s · Streifen #%06X (gesehen #%06X) · Symbole %s verlangt · Tasten #%06X · Kontrast %.1f", Build.VERSION.SDK_INT, nacht.equals("yes") ? "dunkel" : "hell", grund & 0xFFFFFF, hinten & 0xFFFFFF, dunkleSymbole ? "dunkel" : "hell", taste & 0xFFFFFF, best));
                    try (FileOutputStream o = new FileOutputStream(new File(ordner, "farbe-" + nacht + "-" + Integer.toHexString(grund).substring(2) + "-" + dunkleSymbole + ".png"))) { Bitmap.createScaledBitmap(Bitmap.createBitmap(b, 0, h - 300, w, 300), w * 4 / 10, 120, true).compress(Bitmap.CompressFormat.PNG, 90, o); }
                } } }
        } finally { g.executeShellCommand("cmd uimode night no"); }
    }
}
