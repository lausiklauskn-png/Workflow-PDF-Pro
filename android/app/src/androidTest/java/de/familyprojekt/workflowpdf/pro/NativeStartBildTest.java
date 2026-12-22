package de.familyprojekt.workflowpdf.pro;

import android.graphics.Bitmap;
import android.os.SystemClock;
import android.util.Log;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Start der App Bild für Bild: ist je der alte Kopf des Kerns zu sehen? Er ist am breiten roten Knopf „PDF oder Bild“ zu erkennen (eine Zeile, die
 * über mehr als die Hälfte der Breite rot ist, mindestens 40 Zeilen hoch); der neue Kopf hat nur eine kleine rote Kachel und dünne rote Linien.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeStartBildTest {
    private static boolean rot(int c) { int r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255; return r > 190 && g < 80 && b < 80; }
    /** Höchste zusammenhängende Zahl roter Zeilen. */
    private static int balken(Bitmap b) {
        int lang = 0, jetzt = 0, w = b.getWidth(); int[] z = new int[w];
        for (int y = 0; y < b.getHeight(); y++) { b.getPixels(z, 0, w, 0, y, w, 1); int n = 0; for (int c : z) if (rot(c)) n++; jetzt = n > w / 2 ? jetzt + 1 : 0; lang = Math.max(lang, jetzt); }
        return lang;
    }
    private static boolean kachel(Bitmap b) { int w = b.getWidth(), n = 0; int[] z = new int[w]; for (int y = 0; y < b.getHeight() / 5; y++) { b.getPixels(z, 0, w, 0, y, w, 1); int k = 0; for (int c : z) if (rot(c)) k++; if (k > w / 14 && k < w / 2) n++; } return n > 40; }
    @Test public void nieDerAlteKopf() throws Exception {
        String stand = InstrumentationRegistry.getArguments().getString("stand"); Assume.assumeTrue("nur im Messlauf", stand != null);
        File ordner = new File(InstrumentationRegistry.getInstrumentation().getTargetContext().getFilesDir(), "tasten"); ordner.mkdirs(); List<Object[]> bilder = new ArrayList<>(); StringBuilder folge = new StringBuilder(); int altBilder = 0; String zuletzt = ""; long altMs = 0, vorher = 0;
        android.app.UiAutomation ui = InstrumentationRegistry.getInstrumentation().getUiAutomation(); boolean[] weiter = {true};
        for (int runde = 1; runde <= Integer.parseInt(InstrumentationRegistry.getArguments().getString("runden", "3")); runde++) {
            final List<Object[]> hier = new ArrayList<>(); weiter[0] = true; long t0 = SystemClock.uptimeMillis();
            Thread foto = new Thread(() -> { while (weiter[0]) { long t = SystemClock.uptimeMillis() - t0; Bitmap b = ui.takeScreenshot(); if (b != null) { Bitmap s = b.copy(Bitmap.Config.ARGB_8888, false); b.recycle(); hier.add(new Object[]{t, balken(s), kachel(s), Bitmap.createScaledBitmap(s, s.getWidth() * 3 / 10, s.getHeight() * 3 / 10, true)}); s.recycle(); } } });
            foto.start(); try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { Thread.sleep(9000); weiter[0] = false; foto.join(); }
            folge.append(" | Start ").append(runde).append(": ").append(hier.size()).append(" Bilder"); zuletzt = ""; vorher = 0; int nr = 0;
            for (Object[] o : hier) { long t = (Long) o[0]; String art = (Integer) o[1] >= 40 ? "ALT" : (Boolean) o[2] ? "neu" : "leer"; if (art.equals("ALT")) { altBilder++; altMs += Math.max(0, t - vorher); } vorher = t;
                if (!art.equals(zuletzt)) { folge.append(' ').append(art).append('@').append(t); zuletzt = art; nr++; if (nr <= 6) try (FileOutputStream out = new FileOutputStream(new File(ordner, "start-" + stand + "-" + runde + "-" + nr + "-" + art + "-" + t + ".png"))) { ((Bitmap) o[3]).compress(Bitmap.CompressFormat.PNG, 90, out); } } }
            assertTrue("Start " + runde + ": neuer Kopf kam nie, Folge" + folge, folge.toString().contains("neu"));
        }
        Log.i("WFP-Geraete", "STARTBILD " + stand + " API" + android.os.Build.VERSION.SDK_INT + " · alter Kopf auf " + altBilder + " Bildern, etwa " + altMs + " ms" + folge);
        assertEquals("alter Kopf zu sehen:" + folge, 0, altBilder);
    }
}
