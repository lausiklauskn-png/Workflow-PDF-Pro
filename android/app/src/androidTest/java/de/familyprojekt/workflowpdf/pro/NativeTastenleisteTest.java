package de.familyprojekt.workflowpdf.pro;

import android.graphics.Insets;
import android.os.Build;
import android.util.Log;
import android.view.WindowInsets;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Drei-Tasten-Leiste (Zurück, Start, Übersicht): kein festes Bedienteil liegt darunter – hoch, quer, mit offener Tastatur, in Bibliothek,
 * Dokument, „Ausfüllen“ und „Markieren“, Werkzeugleiste an ihrem Platz ab Werk und unten. Das Protokoll nennt, was von Androids Rändern
 * in der Seite ankommt (env() und --safe-area-inset-*). Emulator, kein echtes Gerät.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeTastenleisteTest {
    private static final String TASTEN = "com.android.internal.systemui.navbar.threebutton", GESTEN = "com.android.internal.systemui.navbar.gestural";
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice geraet = UiDevice.getInstance(instr);
    private final List<String> maengel = new ArrayList<>();
    private MainActivity app; private String webview = "";

    private String sh(String b) throws Exception { return geraet.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>();
        instr.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); }));
        assertTrue("WebView antwortet nicht", f.await(15, TimeUnit.SECONDS)); return w.get();
    }
    private void warte(String code, int sek) throws Exception { long e = System.nanoTime() + TimeUnit.SECONDS.toNanos(sek); while (!"true".equals(js(code))) { if (System.nanoTime() > e) fail("Zeit abgelaufen: " + code); Thread.sleep(150); } }
    @After public void zurueck() throws Exception { sh("cmd uimode night no"); sh("settings delete global enable_freeform_support"); sh("settings delete global force_resizable_activities"); sh("cmd overlay disable com.android.internal.display.cutout.emulation.tall"); geraet.setOrientationNatural(); geraet.unfreezeRotation(); }

    /** Rand der Seite, der unter Tasten oder Tastatur liegt, je Seite in CSS-Pixeln: unten, links, rechts. */
    private int[] verdeckt(StringBuilder text) {
        int[] v = new int[5];
        instr.runOnMainSync(() -> {
            WebView w = app.getBridge().getWebView(); android.view.View d = app.getWindow().getDecorView(); int[] o = new int[2]; w.getLocationInWindow(o); float dichte = w.getResources().getDisplayMetrics().density;
            WindowInsets i = d.getRootWindowInsets(); Insets n = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), t = i.getInsets(WindowInsets.Type.ime());
            v[0] = Math.round(Math.max(0, o[1] + w.getHeight() - (d.getHeight() - Math.max(n.bottom, t.bottom))) / dichte);
            v[1] = Math.round(Math.max(0, n.left - o[0]) / dichte); v[2] = Math.round(Math.max(0, o[0] + w.getWidth() - (d.getWidth() - n.right)) / dichte);
            v[3] = Math.round(Math.max(0, n.top - o[1]) / dichte); v[4] = Math.round((o[1] - n.top) / dichte);   // oben verdeckt; mehr Abstand als nötig
            text.append("android: rand o").append(n.top).append(" u").append(n.bottom).append(" l").append(n.left).append(" r").append(n.right).append(" tastatur ").append(t.bottom).append(" fenster ").append(d.getWidth()).append("x").append(d.getHeight())
                .append(" innenabstand ").append(d.getPaddingBottom()).append(" webview ").append(w.getWidth()).append("x").append(w.getHeight()).append("@").append(o[0]).append(",").append(o[1]).append(" dichte ").append(dichte);
        });
        return v;
    }
    private void messen(String wo) throws Exception {
        Thread.sleep(900); StringBuilder text = new StringBuilder(); int[] v = verdeckt(text);
        String seite = js("(()=>{const e=document.createElement('div');e.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.append(e);const c=getComputedStyle(e),r=getComputedStyle(document.documentElement);"
            + "const a={env:[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].join(' '),variable:['top','right','bottom','left'].map(k=>r.getPropertyValue('--safe-area-inset-'+k)||'-').join(' '),css:innerWidth+'x'+innerHeight};e.remove();"
            + "const unten=innerHeight-" + v[0] + ",links=" + v[1] + ",rechts=innerWidth-" + v[2] + ",f=[];"
            + "for(const b of document.querySelectorAll('button,input:not([type=hidden]),select,textarea,summary,a[href],[role=button]')){if(b.closest('#seiten')||!b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;let fest=null;for(let p=b;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p).position;if(s==='fixed'||s==='sticky'||p.id==='edFuss'){fest=p;break;}}if(!fest)continue;"
            + "const r=b.getBoundingClientRect();if(r.width<2||r.height<2||r.top>=innerHeight||r.bottom<=0||r.left>=innerWidth||r.right<=0)continue;let roll=false;for(let p=b.parentElement;p&&p!==fest.parentElement;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll/.test(s.overflowY)&&p.scrollHeight>p.clientHeight+1){const q=p.getBoundingClientRect();roll=q.bottom<=unten+1;}}if(roll)continue;"
            + "const zu=Math.round(Math.max(r.bottom-unten,links>0?links-r.left:0,rechts<innerWidth?r.right-rechts:0));if(zu>1)f.push((b.id||b.getAttribute('aria-label')||b.textContent.trim()||b.tagName).slice(0,24)+' in '+(fest.id||fest.className||fest.tagName).toString().slice(0,24)+' '+zu+'px');}"
            + "const h=document.querySelector('header.kopf'),hc=h&&getComputedStyle(h);a.kopf=h&&h.checkVisibility()?Math.round(h.getBoundingClientRect().top)+'+'+hc.paddingTop:'-';a.darunter=f;return JSON.stringify(a)})()");
        JSONObject a = new JSONObject(new JSONArray("[" + seite + "]").getString(0)); JSONArray d = a.getJSONArray("darunter");
        Log.i("WFP-Geraete", "TASTEN " + webview + " · " + wo + " · env " + a.getString("env") + " · variable " + a.getString("variable") + " · seite " + a.getString("css") + " verdeckt u/l/r/o " + v[0] + "/" + v[1] + "/" + v[2] + "/" + v[3] + " · kopf " + a.getString("kopf") + " · streifen " + farben() + " · " + text);
        if (d.length() > 0) { String m = webview + " · " + wo + ": " + d.length() + " Teile darunter: " + d.join(" | "); maengel.add(m); Log.i("WFP-Geraete", "MANGEL " + m); }
        if (v[0] + v[1] + v[2] + v[3] > 0 && !wo.contains("Tastatur")) mangel(wo + ": Seite liegt unter einer Leiste, u/l/r/o " + v[0] + "/" + v[1] + "/" + v[2] + "/" + v[3]);
        if (v[4] > 1) mangel(wo + ": Abstand oben " + v[4] + " px zu viel");
        String kopf = a.getString("kopf"); if (v[3] == 0 && kopf.contains("+") && Float.parseFloat(kopf.substring(kopf.indexOf('+') + 1).replace("px", "")) > 12) mangel(wo + ": doppelter Abstand oben, Kopf " + kopf);
        File o = new File(app.getFilesDir(), "tasten"); o.mkdirs(); geraet.takeScreenshot(new File(o, (webview + "-" + wo).replaceAll("[^A-Za-z0-9]+", "-") + ".png"), 0.3f, 80);
    }
    private void mangel(String m) { m = webview + " · " + m; maengel.add(m); Log.i("WFP-Geraete", "MANGEL " + m); }
    /** Farbe hinter Status- und Tastenleiste (Bildmitte links, neben Uhr und Tasten): Text darauf muss lesbar bleiben, siehe Bilder. */
    private String farben() {
        android.graphics.Bitmap b = instr.getUiAutomation().takeScreenshot(); if (b == null) return "?"; int x = b.getWidth() * 3 / 10;
        return String.format("oben #%06X unten #%06X", b.getPixel(x, 6) & 0xFFFFFF, b.getPixel(x, b.getHeight() - 6) & 0xFFFFFF);
    }
    private void modus(String overlay, String aussparung) throws Exception {
        sh("cmd overlay enable-exclusive --category " + overlay); sh("cmd overlay " + (aussparung == null ? "disable com.android.internal.display.cutout.emulation.tall" : "enable " + aussparung)); Thread.sleep(3000);
    }
    /** Start: die Lage der Seite im Fenster je Bild; nach dem ersten Bild darf sie sich nicht mehr ändern. */
    private void start(String wie) throws Exception {
        List<String> folge = new ArrayList<>(); boolean foto = false;
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(7);
            while (System.nanoTime() < ende) { AtomicReference<String> l = new AtomicReference<>("");
                instr.runOnMainSync(() -> { WebView w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationInWindow(o); if (w.getHeight() > 0 && app.getWindow().getDecorView().getRootWindowInsets() != null) l.set(o[0] + "," + o[1] + " " + w.getWidth() + "x" + w.getHeight()); });
                if (!l.get().isEmpty() && (folge.isEmpty() || !folge.get(folge.size() - 1).equals(l.get()))) folge.add(l.get());
                if (!foto && System.nanoTime() > ende - TimeUnit.MILLISECONDS.toNanos(6200)) { foto = true; File o = new File(app.getFilesDir(), "tasten"); o.mkdirs(); geraet.takeScreenshot(new File(o, (webview + "-Start-" + wie).replaceAll("[^A-Za-z0-9]+", "-") + ".png"), 0.3f, 80); }
                Thread.sleep(12); }
        }
        Log.i("WFP-Geraete", "START " + webview + " · " + wie + " · Lagen " + folge); if (folge.size() > 1) mangel("Start " + wie + ": Seite springt " + folge);
    }
    private void bereit() throws Exception { warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WPPCopilot&&document.querySelector('#wppLeiste .wpp-k'))", 90); }
    private void dokument() throws Exception {
        js("window.__fertig=0;(async()=>{const {PDFDocument,StandardFonts}=PDFLib,pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica);for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);p.drawText('Erfundene Seite '+(i+1),{x:60,y:760,size:18,font:f});pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:400,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Tastenprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
        warte("window.__fertig===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(3500);
    }
    /** Karte des Pro-Verbunds: eigener Rahmen über der ganzen Seite. */
    private void verbund(String wie) throws Exception {
        js("(()=>{const d=document.createElement('dialog');d.className='native-verbund-karte';d.id='probeKarte';d.innerHTML='<div class=native-verbund-kopf><h2>Karte</h2><button>Zu</button></div><iframe src=\"native/pro-verbund.html\"></iframe>';document.body.append(d);d.showModal();})();true"); Thread.sleep(2500);
        String l = js("(()=>{const d=document.getElementById('probeKarte').getBoundingClientRect(),f=document.querySelector('#probeKarte iframe'),k=f.contentDocument;return [Math.round(d.top),Math.round(innerHeight-d.bottom),Math.round(innerWidth-d.right),k&&k.body?k.body.innerText.trim().length:-1,k?getComputedStyle(k.body).paddingTop:'-'].join(' ')})()");
        Log.i("WFP-Geraete", "VERBUND " + webview + " · " + wie + " · oben/unten/rechts/Textlänge/Innenabstand " + l); messen(wie + " Verbund-Karte"); if (!l.replace("\"", "").startsWith("0 0 0 ") || l.contains(" -1 ") || l.replace("\"", "").startsWith("0 0 0 0 ")) mangel(wie + ": Verbund-Karte füllt die Seite nicht oder ist leer: " + l);
        js("document.getElementById('probeKarte').close();document.getElementById('probeKarte').remove();true");
    }
    private void tippen() throws Exception {
        // „Ausfüllen“ ist ein Umschalter: nur antippen, wenn noch keine Eingabefelder da sind
        js("document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); warte("Boolean(document.querySelector('#seiten input'))", 15);
        // Die Tastatur muss wirklich offen sein, sonst misst der Fall nichts: höchstens dreimal tippen, dann ist es ein Mangel.
        for (int mal = 0; mal < 3 && !tastaturOffen(); mal++) {
        String p = js("(()=>{const e=document.querySelector('#seiten input');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "");
        Thread.sleep(300); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); String[] xy = p.split(",");
        sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(900);
        }
        if (!tastaturOffen()) mangel("Tastatur ging nicht auf");
    }
    private boolean tastaturOffen() { boolean[] o = {false}; instr.runOnMainSync(() -> o[0] = app.getWindow().getDecorView().getRootWindowInsets().isVisible(WindowInsets.Type.ime())); return o[0]; }
    private void tastaturZu() throws Exception {
        js("document.activeElement.blur();true"); instr.runOnMainSync(() -> ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(app.getBridge().getWebView().getWindowToken(), 0)); Thread.sleep(900);
    }
    private void runde(String wie) throws Exception {
        messen(wie + " Dokument");
        js("document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); messen(wie + " Ausfuellen");
        tippen(); messen(wie + " Ausfuellen Tastatur"); tastaturZu();
        js("document.querySelector('#wppUnter')?.dataset.gruppe==='ausfuellen'||document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();document.querySelector('#wppUnter [data-werkzeug=\"felder\"]')?.click();true"); messen(wie + " Felder setzen");
        js("document.querySelector('#wppUnter [data-werkzeug=\"felder\"]')?.click();document.querySelector('#wppWzLeiste [data-gruppe=\"markieren\"]').click();true"); messen(wie + " Markieren");
        js("document.querySelector('#wppWzLeiste [data-gruppe=\"markieren\"]').click();true");
    }
    @Test public void keinBedienteilUnterDenDreiTasten() throws Exception {
        if (Build.VERSION.SDK_INT < 30) return;   // WindowInsets.Type
        sh("settings put secure show_ime_with_hard_keyboard 1"); modus(TASTEN, null); geraet.setOrientationNatural();
        android.content.pm.PackageInfo p = WebView.getCurrentWebViewPackage(); webview = "API" + Build.VERSION.SDK_INT + " WebView" + (p == null ? "?" : p.versionName.split("\\.")[0]);
        start("drei Tasten");
        for (String platz : new String[]{"rechts", "unten"}) try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); bereit();
            js("localStorage.setItem('wpp_ocr_v1','aus');localStorage.setItem('wpp_werkzeugleiste_v1','" + (platz.equals("unten") ? "{\"breit\":{\"seite\":\"u\"},\"schmal\":{\"seite\":\"u\"}}" : "{}") + "');location.reload();true"); Thread.sleep(2500); bereit();
            if (platz.equals("rechts")) { messen("Tasten hoch Bibliothek"); verbund("Tasten hoch"); }
            dokument(); runde("Tasten hoch Leiste " + platz); geraet.setOrientationLeft(); Thread.sleep(2000); runde("Tasten quer Leiste " + platz);
            if (platz.equals("rechts")) { geraet.setOrientationRight(); Thread.sleep(2000); messen("Tasten quer andersherum"); }
            geraet.setOrientationNatural(); Thread.sleep(1500);
        }
        for (String[] m : new String[][]{{"Gesten", GESTEN, null}, {"Aussparung", TASTEN, "com.android.internal.display.cutout.emulation.tall"}}) {
            modus(m[1], m[2]); start(m[0]);
            try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
                s.onActivity(a -> app = a); bereit(); js("localStorage.setItem('wpp_werkzeugleiste_v1','{}');true"); dokument();
                messen(m[0] + " hoch Dokument"); js("document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); messen(m[0] + " hoch Ausfuellen"); tippen(); messen(m[0] + " hoch Tastatur"); tastaturZu();
                geraet.setOrientationLeft(); Thread.sleep(2000); messen(m[0] + " quer"); geraet.setOrientationNatural(); Thread.sleep(1500);
            }
        }
        // Dunkelmodus des Handys, im Betrieb umgeschaltet und beim Start; danach freies Fenster mit Leiste oben (DeX-ähnlich)
        modus(TASTEN, null);
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); bereit(); dokument(); sh("cmd uimode night yes"); Thread.sleep(2000); messen("dunkel im Betrieb hoch");
            js("document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); tippen(); messen("dunkel Tastatur"); tastaturZu(); geraet.setOrientationLeft(); Thread.sleep(2000); messen("dunkel quer"); geraet.setOrientationNatural(); Thread.sleep(1500);
        }
        start("dunkel");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { s.onActivity(a -> app = a); bereit(); messen("dunkel Start Bibliothek"); }
        sh("cmd uimode night no"); Thread.sleep(1500); sh("settings put global enable_freeform_support 1"); sh("settings put global force_resizable_activities 1");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); bereit(); dokument(); int t = app.getTaskId();
            sh("am start -n " + app.getPackageName() + "/" + MainActivity.class.getName() + " --windowingMode 5"); Thread.sleep(1500); sh("am task resize " + t + " 60 300 1000 1900"); Thread.sleep(2000);
            Log.i("WFP-Geraete", "FREIES FENSTER " + webview + " " + (app.isInMultiWindowMode() ? "ja" : "NICHT VERFUEGBAR"));
            if (app.isInMultiWindowMode()) { messen("Fenster Dokument"); js("document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); messen("Fenster Ausfuellen"); tippen(); messen("Fenster Tastatur"); tastaturZu(); }
        }
        assertTrue(maengel.size() + " Mängel:\n" + String.join("\n", maengel), maengel.isEmpty());
    }
}
