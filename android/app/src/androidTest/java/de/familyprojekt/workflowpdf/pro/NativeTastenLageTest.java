package de.familyprojekt.workflowpdf.pro;

import android.graphics.Insets;
import android.graphics.Rect;
import android.os.Build;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.By;
import androidx.test.uiautomator.UiDevice;
import androidx.test.uiautomator.UiObject2;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Drei Tasten gegen die Seite, ohne Androids gemeldeten Rändern zu glauben: die Lage der echten Knöpfe (Zurück, Start, Übersicht) kommt aus der
 * Bedienungshilfe und wird mit der Fläche der WebView auf dem Schirm verglichen. Ohne gefundene Knöpfe zählt die Lage als nicht gemessen.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeTastenLageTest {
    private static final String TASTEN = "com.android.internal.systemui.navbar.threebutton", GESTEN = "com.android.internal.systemui.navbar.gestural";
    private static final Pattern KNOPF = Pattern.compile(".*:id/(back|home|recent_apps)");
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice geraet = UiDevice.getInstance(instr);
    private final List<String> maengel = new ArrayList<>();
    private MainActivity app; private String name = "";

    private String sh(String b) throws Exception { return geraet.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>();
        instr.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); }));
        assertTrue("WebView antwortet nicht", f.await(15, TimeUnit.SECONDS)); return w.get();
    }
    private void warte(String code, int sek) throws Exception { long e = System.nanoTime() + TimeUnit.SECONDS.toNanos(sek); while (!"true".equals(js(code))) { if (System.nanoTime() > e) fail("Zeit abgelaufen: " + code); Thread.sleep(150); } }
    @After public void zurueck() throws Exception { sh("cmd overlay enable-exclusive --category " + TASTEN); geraet.setOrientationNatural(); geraet.unfreezeRotation(); }

    /** Welche Leisten sind wirklich an? Android sagt es dreifach: Einstellung, Overlays, Ränder. */
    private String zustand() throws Exception {
        StringBuilder t = new StringBuilder("navigation_mode ").append(sh("settings get secure navigation_mode")).append(" an:");
        for (String z : sh("cmd overlay list").split("\n")) if (z.contains("systemui.navbar.") && z.contains("[x]")) t.append(' ').append(z.substring(z.lastIndexOf('.') + 1).trim());
        return t.toString();
    }
    private void messen(String wo, boolean tastenErwartet) throws Exception {
        Thread.sleep(1500); Rect seite = new Rect(); StringBuilder t = new StringBuilder(); int[] frei = new int[1];
        instr.runOnMainSync(() -> {
            WebView w = app.getBridge().getWebView(); View d = app.getWindow().getDecorView(); int[] o = new int[2]; w.getLocationOnScreen(o); seite.set(o[0], o[1], o[0] + w.getWidth(), o[1] + w.getHeight());
            WindowInsets i = d.getRootWindowInsets(); Insets n = i.getInsets(WindowInsets.Type.navigationBars()), a = i.getInsets(WindowInsets.Type.systemBars()), m = i.getInsets(WindowInsets.Type.ime());
            t.append("fenster ").append(d.getWidth()).append('x').append(d.getHeight()).append(" gemeldet navigationBars l").append(n.left).append(" u").append(n.bottom).append(" r").append(n.right).append(" oben ").append(a.top).append(" tastatur ").append(m.bottom).append(" dichte ").append(d.getResources().getDisplayMetrics().density);
        });
        StringBuilder k = new StringBuilder(); int zahl = 0; List<String> darauf = new ArrayList<>();
        for (UiObject2 u : geraet.findObjects(By.res(KNOPF))) {
            String id = u.getResourceName(), paket = u.getApplicationPackage(); if (paket != null && paket.startsWith("de.familyprojekt")) continue; Rect r = u.getVisibleBounds(); if (r.isEmpty()) continue;
            zahl++; id = id.substring(id.indexOf('/') + 1); k.append(' ').append(id).append(r.toShortString()); if (Rect.intersects(r, seite)) darauf.add(id);
        }
        String urteil = zahl == 0 ? (tastenErwartet ? "KEINE KNÖPFE GEFUNDEN, nicht gemessen" : "keine Knöpfe") : darauf.isEmpty() ? "frei" : "AUF DER SEITE: " + darauf;
        Log.i("WFP-Geraete", "LAGE " + name + " · " + wo + " · " + urteil + " · seite " + seite.toShortString() + " · knöpfe" + k + " · " + t + " · " + zustand());
        if (tastenErwartet && !"frei".equals(urteil)) maengel.add(wo + ": " + urteil);
        File o = new File(app.getFilesDir(), "tasten"); o.mkdirs(); geraet.takeScreenshot(new File(o, (name + "-" + wo).replaceAll("[^A-Za-z0-9]+", "-") + ".png"), 0.35f, 80);
    }
    private boolean offen() { boolean[] o = {false}; instr.runOnMainSync(() -> o[0] = app.getWindow().getDecorView().getRootWindowInsets().isVisible(WindowInsets.Type.ime())); return o[0]; }
    private void tastatur() throws Exception {
        js("document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); warte("Boolean(document.querySelector('#seiten input'))", 15);
        for (int mal = 0; mal < 3 && !offen(); mal++) {
            String[] xy = js("(()=>{const e=document.querySelector('#seiten input');e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return (q.left+q.width/2)*devicePixelRatio+','+(q.top+q.height/2)*devicePixelRatio})()").replace("\"", "").split(",");
            Thread.sleep(300); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(1500);
        }
        if (!offen()) maengel.add("Tastatur ging nicht auf");
    }
    private void tastaturZu() throws Exception { js("document.activeElement.blur();true"); instr.runOnMainSync(() -> ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(app.getBridge().getWebView().getWindowToken(), 0)); Thread.sleep(1000); }
    private String lage() { return geraet.getDisplayWidth() < geraet.getDisplayHeight() ? "hoch" : "quer"; }

    private void runde(String wie, boolean erwartet) throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&document.querySelector('#wppLeiste .wpp-k'))", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');true"); messen(wie + " " + lage() + " Bibliothek", erwartet);
            js("window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<2;i++){const q=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(q,{x:60,y:600,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Lageprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===2", 60); Thread.sleep(2500);
            for (int dreh = 0; dreh < 2; dreh++) {
                if (dreh == 1) { geraet.setOrientationLeft(); Thread.sleep(2500); }
                js("document.querySelector('#wppUnter')||document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); messen(wie + " " + lage() + " Ausfuellen", erwartet);
                tastatur(); messen(wie + " " + lage() + " Tastatur", erwartet); tastaturZu();
            }
            geraet.setOrientationNatural(); Thread.sleep(1500);
        }
    }
    @Test public void dieTastenLiegenNebenDerSeite() throws Exception {
        org.junit.Assume.assumeTrue("nur im Messlauf", InstrumentationRegistry.getArguments().getString("stand") != null && Build.VERSION.SDK_INT >= 30);
        android.content.pm.PackageInfo p = WebView.getCurrentWebViewPackage(); name = InstrumentationRegistry.getArguments().getString("stand") + " API" + Build.VERSION.SDK_INT + " WebView" + (p == null ? "?" : p.versionName.split("\\.")[0]);
        sh("settings put secure show_ime_with_hard_keyboard 1"); geraet.setOrientationNatural();
        sh("cmd overlay enable-exclusive --category " + TASTEN); Thread.sleep(4000); runde("exklusiv", true);
        // Nachgestellt, zählt nicht als Mangel: beide Leisten zugleich an (Vermutung zum Fund der Private Akte)
        sh("cmd overlay enable " + GESTEN); sh("cmd overlay enable " + TASTEN); Thread.sleep(4000); runde("beide an", false);
        assertTrue(maengel.size() + " Mängel:\n" + String.join("\n", maengel), maengel.isEmpty());
    }
}
