package de.familyprojekt.workflowpdf.pro;

import android.graphics.Insets;
import android.os.Build;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Freies Fenster (Android 12/12L): Die Fensterleiste liegt dort als Teil der App im Fenster. Der Kopf der App darf nicht darunter liegen,
 * die Leiste muss ganz oben sitzen, und dazwischen darf kein leerer Streifen stehen. Emulator; Samsung DeX hat eine eigene Leiste.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeFreiesFensterTest {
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
    @After public void zurueck() throws Exception { sh("settings delete global enable_freeform_support"); sh("settings delete global force_resizable_activities"); }

    private static String kasten(View v) { int[] o = new int[2]; v.getLocationInWindow(o); return v.getWidth() + "x" + v.getHeight() + "@" + o[0] + "," + o[1]; }
    private static String id(View v) { try { return v.getId() == View.NO_ID ? "" : v.getResources().getResourceEntryName(v.getId()); } catch (Exception e) { return ""; } }
    private static View leiste(View v) {
        if (id(v).equals("caption") && v.getVisibility() == View.VISIBLE && v.getHeight() > 0) return v;
        if (v instanceof ViewGroup && !(v instanceof WebView)) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) { View t = leiste(((ViewGroup) v).getChildAt(i)); if (t != null) return t; }
        return null;
    }
    private static void baum(View v, int tiefe, StringBuilder t) {
        t.append(" [").append(tiefe).append(' ').append(v.getClass().getSimpleName()).append(' ').append(id(v)).append(' ').append(kasten(v)).append(" p").append(v.getPaddingTop()).append(v.getVisibility() == View.VISIBLE ? "" : " weg").append(']');
        if (tiefe < 5 && v instanceof ViewGroup && !(v instanceof WebView)) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) baum(((ViewGroup) v).getChildAt(i), tiefe + 1, t);
    }
    private static String r(Insets i) { return i.left + "," + i.top + "," + i.right + "," + i.bottom; }

    private void messen(String wo, boolean mitBaum) throws Exception {
        Thread.sleep(1500); StringBuilder t = new StringBuilder(); int[] w = new int[4]; boolean[] hat = {false}; float[] dichte = {1};
        instr.runOnMainSync(() -> {
            View d = app.getWindow().getDecorView(); WebView v = app.getBridge().getWebView(); int[] o = new int[2]; v.getLocationInWindow(o); w[0] = o[1]; dichte[0] = d.getResources().getDisplayMetrics().density;
            WindowInsets i = d.getRootWindowInsets(); View l = leiste(d); if (l != null) { hat[0] = true; l.getLocationInWindow(o); w[1] = o[1]; w[2] = o[1] + l.getHeight(); }
            t.append("fenster ").append(d.getWidth()).append('x').append(d.getHeight()).append(" insets l,o,r,u systemBars ").append(r(i.getInsets(WindowInsets.Type.systemBars()))).append(" statusBars ").append(r(i.getInsets(WindowInsets.Type.statusBars())))
                .append(" captionBar ").append(r(i.getInsets(WindowInsets.Type.captionBar()))).append(" displayCutout ").append(r(i.getInsets(WindowInsets.Type.displayCutout()))).append(" ime ").append(i.getInsets(WindowInsets.Type.ime()).bottom)
                .append(" · abstand am Fenster ").append(d.getPaddingTop()).append('/').append(d.getPaddingBottom()).append(" · leiste ").append(l == null ? "keine" : kasten(l)).append(" · webview ").append(kasten(v));
            if (mitBaum) { StringBuilder b = new StringBuilder(); baum(d, 0, b); Log.i("WFP-Geraete", "BAUM " + name + " · " + wo + b); }
        });
        JSONObject a = new JSONObject(new JSONArray("[" + js("(()=>{const e=document.createElement('div');e.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.append(e);const c=getComputedStyle(e),env=[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].join(' ');e.remove();"
            + "const h=document.querySelector('header.kopf'),s=h&&h.checkVisibility(),k=s?[...h.querySelectorAll('button,a,h1,.marke')].filter(x=>x.checkVisibility()).map(x=>x.getBoundingClientRect()).filter(x=>x.width>2&&x.height>2):[];"
            + "return JSON.stringify({env,css:innerWidth+'x'+innerHeight,kopf:s?Math.round(h.getBoundingClientRect().top)+'+'+getComputedStyle(h).paddingTop:'-',erstes:k.length?Math.min(...k.map(x=>x.top)):-1,dpr:devicePixelRatio})})()") + "]").getString(0));
        double erstes = a.getDouble("erstes"); int kopf = erstes < 0 ? -1 : (int) Math.round(w[0] + erstes * a.getDouble("dpr"));
        String urteil = !hat[0] ? "keine Fensterleiste" : "Leiste " + w[1] + "…" + w[2] + ", erster Knopf des Kopfs bei " + kopf + (w[1] > 1 ? " · LEISTE VERSCHOBEN um " + w[1] : "") + (kopf >= 0 && kopf < w[2] ? " · KOPF VERDECKT um " + (w[2] - kopf) : "") + (kopf > w[2] + 24 * dichte[0] ? " · LEERER STREIFEN " + (kopf - w[2]) : "");
        Log.i("WFP-Geraete", "FENSTER " + name + " · " + wo + " · " + urteil + " · env " + a.getString("env") + " · seite " + a.getString("css") + " kopf " + a.getString("kopf") + " · " + t);
        if (urteil.matches(".*(VERSCHOBEN|VERDECKT|STREIFEN).*")) maengel.add(wo + ": " + urteil);
        File o = new File(app.getFilesDir(), "tasten"); o.mkdirs(); geraet.takeScreenshot(new File(o, (name + "-" + wo).replaceAll("[^A-Za-z0-9]+", "-") + ".png"), 0.4f, 80);
    }
    /** Der echte Knopf in Androids Fensterleiste, mit dem Finger getippt. */
    private void maximieren() throws Exception {
        int[] m = new int[2]; instr.runOnMainSync(() -> { View l = leiste(app.getWindow().getDecorView()); View k = l == null ? null : l.findViewById(l.getResources().getIdentifier("maximize_window", "id", "android")); if (k != null) { k.getLocationOnScreen(m); m[0] += k.getWidth() / 2; m[1] += k.getHeight() / 2; } });
        assertTrue("Maximieren-Knopf nicht gefunden", m[0] > 0); sh("input tap " + m[0] + " " + m[1]); Thread.sleep(2500);
    }
    private boolean offen() { boolean[] o = {false}; instr.runOnMainSync(() -> o[0] = app.getWindow().getDecorView().getRootWindowInsets().isVisible(WindowInsets.Type.ime())); return o[0]; }
    private void tastatur() throws Exception {
        js("document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); warte("Boolean(document.querySelector('#seiten input'))", 15);
        for (int mal = 0; mal < 3 && !offen(); mal++) {
            String[] xy = js("(()=>{const e=document.querySelector('#seiten input');e.scrollIntoView({block:'center'});const q=e.getBoundingClientRect();return (q.left+q.width/2)*devicePixelRatio+','+(q.top+q.height/2)*devicePixelRatio})()").replace("\"", "").split(",");
            Thread.sleep(300); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(1500);
        }
        if (!offen()) maengel.add("Tastatur ging im Fenster nicht auf");
    }
    private void tastaturLage() throws Exception {
        int[] l = new int[2]; instr.runOnMainSync(() -> { View d = app.getWindow().getDecorView(), w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationInWindow(o); l[0] = o[1] + w.getHeight(); l[1] = d.getHeight() - d.getRootWindowInsets().getInsets(WindowInsets.Type.ime()).bottom; });
        String feld = js("(()=>{const e=document.activeElement,q=e.getBoundingClientRect();return e.matches('#seiten input')&&q.top>=0&&q.bottom<=innerHeight})()");
        Log.i("WFP-Geraete", "TASTATUR " + name + " · Seite endet bei " + l[0] + ", Tastatur beginnt bei " + l[1] + ", Feld sichtbar und aktiv " + feld);
        if (l[0] > l[1] || !"true".equals(feld)) maengel.add("Tastatur im Fenster: Seite bis " + l[0] + ", Tastatur ab " + l[1] + ", Feld sichtbar " + feld);
    }
    private void bereit() throws Exception { warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&document.querySelector('#wppLeiste .wpp-k'))", 90); }
    private void groesse(int l, int o, int r, int u) throws Exception { sh("am task resize " + app.getTaskId() + " " + l + " " + o + " " + r + " " + u); }

    @Test public void kopfUnterDerFensterleisteFrei() throws Exception {
        // Nur auf Zuruf (tools: -e stand neu): braucht den Schalter für freie Fenster samt Neustart des Emulators und ändert Fenstermodi.
        org.junit.Assume.assumeTrue("nur im Messlauf freies Fenster", InstrumentationRegistry.getArguments().getString("stand") != null && Build.VERSION.SDK_INT >= 30);
        android.content.pm.PackageInfo p = WebView.getCurrentWebViewPackage(); name = InstrumentationRegistry.getArguments().getString("stand", "neu") + " API" + Build.VERSION.SDK_INT + " WebView" + (p == null ? "?" : p.versionName.split("\\.")[0]);
        sh("settings put secure show_ime_with_hard_keyboard 1"); sh("settings put global enable_freeform_support 1"); sh("settings put global force_resizable_activities 1");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); bereit(); messen("0 Vollbild", false); int b = geraet.getDisplayWidth(), h = geraet.getDisplayHeight();
            String start = "am start -n " + app.getPackageName() + "/" + MainActivity.class.getName() + " --windowingMode ";
            sh(start + "5"); Thread.sleep(1500); groesse(100, 150, 920, 1350);
            Log.i("WFP-Geraete", "FREIES FENSTER " + name + " " + (app.isInMultiWindowMode() ? "ja" : "NICHT VERFUEGBAR")); if (!app.isInMultiWindowMode()) { Thread.sleep(1500); if (!app.isInMultiWindowMode()) fail("Freies Fenster nicht verfügbar"); }
            messen("1 klein", true);
            js("window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<2;i++){const q=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(q,{x:60,y:600,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Fensterprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===2", 60); Thread.sleep(3000); messen("2 klein Dokument", false);
            // Tastatur im Fenster, das bis fast nach unten reicht: das Feld bleibt sichtbar, die Seite endet über der Tastatur
            groesse(100, 150, 1300, h - 80); Thread.sleep(1500); tastatur(); messen("2b Tastatur im Fenster", false); tastaturLage();
            js("document.activeElement.blur();true"); instr.runOnMainSync(() -> ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(app.getBridge().getWebView().getWindowToken(), 0)); Thread.sleep(1000);
            groesse(0, 60, b / 2, h - 60); messen("3 halb", false); groesse(0, 0, b, h); messen("4 ganz gefuellt", false); groesse(200, 200, 1500, 1300); messen("5 mittel im Betrieb", false);
            maximieren(); messen("6 maximiert", true); if (app.isInMultiWindowMode()) maengel.add("Maximieren-Knopf ohne Wirkung"); sh(start + "5"); Thread.sleep(1500); groesse(100, 150, 1300, 1350); messen("7 zurueck im Fenster", false);
            s.recreate(); s.onActivity(a -> app = a); bereit(); messen("8 neu gestartet im Fenster", true);
            js("location.reload();true"); Thread.sleep(2500); bereit(); messen("9 Seite neu geladen", false);
        }
        assertTrue(maengel.size() + " Mängel:\n" + String.join("\n", maengel), maengel.isEmpty());
    }
}
