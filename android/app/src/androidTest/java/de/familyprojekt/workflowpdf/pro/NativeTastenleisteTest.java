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
    private static final String TASTEN = "com.android.internal.systemui.navbar.threebutton";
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
    @After public void zurueck() throws Exception { geraet.setOrientationNatural(); geraet.unfreezeRotation(); }

    /** Rand der Seite, der unter Tasten oder Tastatur liegt, je Seite in CSS-Pixeln: unten, links, rechts. */
    private int[] verdeckt(StringBuilder text) {
        int[] v = new int[3];
        instr.runOnMainSync(() -> {
            WebView w = app.getBridge().getWebView(); android.view.View d = app.getWindow().getDecorView(); int[] o = new int[2]; w.getLocationInWindow(o); float dichte = w.getResources().getDisplayMetrics().density;
            WindowInsets i = d.getRootWindowInsets(); Insets n = i.getInsets(WindowInsets.Type.navigationBars()), t = i.getInsets(WindowInsets.Type.ime());
            v[0] = Math.round(Math.max(0, o[1] + w.getHeight() - (d.getHeight() - Math.max(n.bottom, t.bottom))) / dichte);
            v[1] = Math.round(Math.max(0, n.left - o[0]) / dichte); v[2] = Math.round(Math.max(0, o[0] + w.getWidth() - (d.getWidth() - n.right)) / dichte);
            text.append("android: tasten u").append(n.bottom).append(" l").append(n.left).append(" r").append(n.right).append(" tastatur ").append(t.bottom).append(" fenster ").append(d.getWidth()).append("x").append(d.getHeight())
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
            + "a.darunter=f;return JSON.stringify(a)})()");
        JSONObject a = new JSONObject(new JSONArray("[" + seite + "]").getString(0)); JSONArray d = a.getJSONArray("darunter");
        Log.i("WFP-Geraete", "TASTEN " + webview + " · " + wo + " · env " + a.getString("env") + " · variable " + a.getString("variable") + " · seite " + a.getString("css") + " verdeckt u/l/r " + v[0] + "/" + v[1] + "/" + v[2] + " · " + text);
        if (d.length() > 0) { String m = webview + " · " + wo + ": " + d.length() + " Teile darunter: " + d.join(" | "); maengel.add(m); Log.i("WFP-Geraete", "MANGEL " + m); }
        File o = new File(app.getFilesDir(), "tasten"); o.mkdirs(); geraet.takeScreenshot(new File(o, (webview + "-" + wo).replaceAll("[^A-Za-z0-9]+", "-") + ".png"), 0.3f, 80);
    }
    private void tippen() throws Exception {
        String p = js("(()=>{const e=document.querySelector('#seiten input');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "");
        Thread.sleep(300); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); String[] xy = p.split(",");
        sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(900);
    }
    private void tastaturZu() throws Exception {
        js("document.activeElement.blur();true"); instr.runOnMainSync(() -> ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(app.getBridge().getWebView().getWindowToken(), 0)); Thread.sleep(900);
    }
    private void runde(String wie) throws Exception {
        messen(wie + " Dokument");
        js("document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();true"); Thread.sleep(500); js("document.querySelector('#wppUnter [data-werkzeug=\"ausfuellen\"]')?.click();true"); messen(wie + " Ausfuellen");
        tippen(); messen(wie + " Ausfuellen Tastatur"); tastaturZu();
        js("document.querySelector('#wppUnter')?.dataset.gruppe==='ausfuellen'||document.querySelector('#wppWzLeiste [data-gruppe=\"ausfuellen\"]').click();document.querySelector('#wppUnter [data-werkzeug=\"felder\"]')?.click();true"); messen(wie + " Felder setzen");
        js("document.querySelector('#wppUnter [data-werkzeug=\"felder\"]')?.click();document.querySelector('#wppWzLeiste [data-gruppe=\"markieren\"]').click();true"); messen(wie + " Markieren");
        js("document.querySelector('#wppWzLeiste [data-gruppe=\"markieren\"]').click();true");
    }
    @Test public void keinBedienteilUnterDenDreiTasten() throws Exception {
        if (Build.VERSION.SDK_INT < 30) return;   // WindowInsets.Type
        sh("cmd overlay enable-exclusive --category " + TASTEN); sh("settings put secure show_ime_with_hard_keyboard 1"); Thread.sleep(2500);
        android.content.pm.PackageInfo p = WebView.getCurrentWebViewPackage(); webview = "API" + Build.VERSION.SDK_INT + " WebView" + (p == null ? "?" : p.versionName.split("\\.")[0]);
        geraet.setOrientationNatural();
        for (String platz : new String[]{"rechts", "unten"}) try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WPPCopilot&&document.querySelector('#wppLeiste .wpp-k'))", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');localStorage.setItem('wpp_werkzeugleiste_v1','" + (platz.equals("unten") ? "{\"breit\":{\"seite\":\"u\"},\"schmal\":{\"seite\":\"u\"}}" : "{}") + "');location.reload();true"); Thread.sleep(2500);
            warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WPPCopilot&&document.querySelector('#wppLeiste .wpp-k'))", 90);
            if (platz.equals("rechts")) messen("hoch Bibliothek");
            js("window.__fertig=0;(async()=>{const {PDFDocument,StandardFonts}=PDFLib,pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica);for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);p.drawText('Erfundene Seite '+(i+1),{x:60,y:760,size:18,font:f});pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:400,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Tastenprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(3500);
            runde("hoch Leiste " + platz); geraet.setOrientationLeft(); Thread.sleep(2000); runde("quer Leiste " + platz); geraet.setOrientationNatural(); Thread.sleep(1500);
        }
        assertTrue(maengel.size() + " Mängel:\n" + String.join("\n", maengel), maengel.isEmpty());
    }
}
