package de.familyprojekt.workflowpdf.pro;

import android.os.Build;
import android.util.Log;
import android.view.View;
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
import java.util.regex.*;
import org.json.JSONObject;
import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** MESSUNG, keine Probe der normalen Reihe. */
@RunWith(AndroidJUnit4.class)
public final class NativeGboardTest {
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice geraet = UiDevice.getInstance(instr);
    private final List<String> maengel = new ArrayList<>();
    private MainActivity app;
    private static final String MESSER = "(()=>{if(window.__l)return true;window.__l=[];const z=(...a)=>{__l.push(Math.round(performance.now())+' '+a.join(' '));if(__l.length>300)__l.shift()};const id=e=>e&&(e.id||e.title||e.tagName)||'-';"
        + "for(const E of [HTMLInputElement,HTMLTextAreaElement]){const v=Object.getOwnPropertyDescriptor(E.prototype,'value');Object.defineProperty(E.prototype,'value',{configurable:true,get(){return v.get.call(this)},set(x){v.set.call(this,x);if(this.matches('#seiten input,.wpp-bruecke,#cp-feld'))z('APP-WERT',id(this),JSON.stringify(x))}});}"
        + "for(const n of ['focus','blur']){const o=HTMLElement.prototype[n];HTMLElement.prototype[n]=function(...a){z('APP-'+n,id(this),(new Error().stack||'').split('\\n').slice(2,4).map(x=>x.trim().slice(-70)).join(' < '));return o.apply(this,a)}}"
        + "for(const t of ['pointerdown','beforeinput','input','compositionstart','compositionupdate','compositionend','focusin','focusout'])document.addEventListener(t,e=>z(t,id(e.target),e.inputType||'',e.data==null?'':JSON.stringify(e.data),e.target&&'selectionStart'in e.target?e.target.value+' marke '+e.target.selectionStart:''),true);"
        + "for(const t of ['resize','focus','blur'])addEventListener(t,e=>{if(e.target===window)z('FENSTER-'+t,innerWidth+'x'+innerHeight)},true);document.addEventListener('visibilitychange',()=>z('sichtbar',document.visibilityState));new MutationObserver(()=>z('neu gezeichnet')).observe(document.getElementById('seiten'),{childList:true})})();true";
    private String sh(String befehl) throws Exception { return geraet.executeShellCommand(befehl).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch fertig = new CountDownLatch(1); AtomicReference<String> wert = new AtomicReference<>();
        instr.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { wert.set(r); fertig.countDown(); }));
        assertTrue("WebView antwortet nicht", fertig.await(15, TimeUnit.SECONDS)); return wert.get();
    }
    private boolean bis(String code, int sekunden) throws Exception {
        long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(sekunden);
        do { if ("true".equals(js(code))) return true; Thread.sleep(150); } while (System.nanoTime() < ende);
        return false;
    }
    private void warte(String code, int sekunden) throws Exception { if (!bis(code, sekunden)) fail("Zeit abgelaufen: " + code); }
    private void pruefe(String was, boolean gut) { if (!gut) { maengel.add(was); Log.i("WFP-Geraete", "MANGEL " + was); } }
    private void bild(String name) { File ordner = new File(app.getFilesDir(), "geraete"); ordner.mkdirs(); geraet.takeScreenshot(new File(ordner, name + ".png"), 0.5f, 80); }

    @Before public void sauber() throws Exception { zuruecksetzen(); sh("settings put secure show_ime_with_hard_keyboard 1"); }
    @After public void zuruecksetzen() throws Exception {
        sh("wm size reset"); sh("wm density reset"); sh("settings put system font_scale 1.0"); sh("cmd uimode night no"); sh("settings delete secure font_weight_adjustment"); sh("settings delete global display_features"); sh("settings delete global enable_freeform_support"); sh("settings delete global force_resizable_activities");
        if (sh("cmd device_state print-states").contains("CLOSED")) sh("cmd device_state state reset");
        geraet.setOrientationNatural(); geraet.unfreezeRotation(); if (tastatur) { sh("ime reset"); tastatur = false; }
    }
    private boolean tastatur;
    /** Eigene Bildschirmtastatur für das Tippen, siehe ProbeTastatur: die des Emulators verschiebt beim Umbau selbst die Schreibmarke. */
    private void pruefTastatur() throws Exception {
        String t = instr.getContext().getPackageName() + "/" + ProbeTastatur.KENNUNG; tastatur = true; sh("ime enable " + t); sh("ime set " + t);
        for (int i = 0; i < 50 && !t.equals(sh("settings get secure default_input_method")); i++) Thread.sleep(100);
        assertEquals("Prüf-Tastatur nicht gewählt", t, sh("settings get secure default_input_method")); Thread.sleep(800);
    }

    private void starte(ActivityScenario<MainActivity> s) throws Exception {
        s.onActivity(a -> app = a);
        warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPCopilot&&window.WPPDokument&&window.WFPNativeFiles)", 90);
        js("localStorage.setItem('wpp_ocr_v1','aus');window.__marke='geblieben';window.__fertig=0;(async()=>{const {PDFDocument,StandardFonts}=PDFLib,pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica);"
            + "for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);p.drawText('Erfundene Seite '+(i+1),{x:60,y:760,size:18,font:f});pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:300,width:240,height:28});}"
            + "await __wfpdf.importDateien([new File([await pdf.save()],'Falzprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
        warte("window.__fertig===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===3", 60);
        Thread.sleep(800);
    }
    private String zustand() throws Exception {
        AtomicReference<String> rahmen = new AtomicReference<>("");
        instr.runOnMainSync(() -> { View d = app.getWindow().getDecorView(); WebView w = app.getBridge().getWebView(); rahmen.set("fenster=" + d.getWidth() + "x" + d.getHeight() + " innenabstand=" + d.getPaddingTop() + "/" + d.getPaddingBottom() + " webview=" + w.getWidth() + "x" + w.getHeight() + " y=" + ort(w)); });
        return js("JSON.stringify({css:innerWidth+'x'+innerHeight,seite:document.querySelector('[data-dok-seite]')?.value,zoom:__wfpdf.S.zoom,aktiv:document.activeElement?.id||document.activeElement?.title||document.activeElement?.tagName})").replace("\\\"", "") + " " + rahmen.get();
    }
    private String haelfte() throws Exception { Matcher m = Pattern.compile("Physical size: (\\d+)x(\\d+)").matcher(sh("wm size")); assertTrue(m.find()); return Integer.parseInt(m.group(1)) / 2 + "x" + m.group(2); }
    private int zweiteTipps;
    /** Antippen, bis die Bildschirmtastatur steht. Bekannte Grenze der App (22./23.12.2026, auch in 1.0.32; im nackten Fenster nie): kurz nach dem Start geht sie
     *  selten erst beim zweiten Antippen auf. Das steht dann im Protokoll; öfter als einmal je Probe oder auch beim zweiten Mal nicht ist ein Fehler. */
    private void antippen(String feld) throws Exception {
        tipp(feld); if (tastaturSichtbar(8)) return;
        Log.i("WFP-Geraete", "BEKANNTE GRENZE Tastatur geht erst beim zweiten Antippen auf " + zustand()); if (++zweiteTipps > 1) fail("Tastatur schon zum zweiten Mal in dieser Probe erst beim zweiten Antippen " + zustand());
        tipp(feld); if (!tastaturSichtbar(20)) fail("Feld zweimal angetippt, aber die Bildschirmtastatur geht nicht auf " + zustand());
    }
    /** Tippen über das System (Tastaturweg), nicht per Skript in das Feld geschrieben. */
    private void tipp(String feld) throws Exception {
        if (!"true".equals(js("Boolean(" + feld + ")"))) throw new AssertionError("Feld ist weg, Abbruch.\n" + String.join("\n", maengel));
        String p = js("(()=>{const e=" + feld + ";e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "");
        Thread.sleep(300); int[] ort = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(ort));
        String[] xy = p.split(","); sh("input tap " + (ort[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (ort[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(900);
    }
    /** Getippt wird erst, wenn die Tastatur steht: auf einem ausgelasteten Rechner geht sie erst nach Sekunden auf. */
    private boolean tastaturSichtbar(int sekunden) throws Exception {
        long von = System.nanoTime(), ende = von + TimeUnit.SECONDS.toNanos(sekunden); AtomicReference<Boolean> da = new AtomicReference<>(false);
        do {
            instr.runOnMainSync(() -> { androidx.core.view.WindowInsetsCompat i = androidx.core.view.ViewCompat.getRootWindowInsets(app.getWindow().getDecorView()); da.set(i != null && i.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime())); });
            if (da.get()) { Log.i("WFP-Geraete", "TASTATUR offen nach 900 + " + (System.nanoTime() - von) / 1_000_000 + " ms"); Thread.sleep(300); return true; } Thread.sleep(150);
        } while (System.nanoTime() < ende);
        return false;
    }
    private static int ort(View v) { int[] o = new int[2]; v.getLocationInWindow(o); return o[1]; }
    private void lage(String wann) throws Exception {
        boolean[] h = new boolean[3]; instr.runOnMainSync(() -> { WebView w = app.getBridge().getWebView(); h[0] = w.hasFocus(); h[1] = w.hasWindowFocus(); h[2] = ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).isActive(w); });
        js("window.__bild=0;(function f(){if(window.__bild<999){window.__bild++;requestAnimationFrame(f)}})();true"); Thread.sleep(1000);
        Log.i("WFP-Geraete", "LAGE " + wann + " aktiv=" + js("(document.activeElement?.id||document.activeElement?.title||document.activeElement?.tagName)+' hasFocus='+document.hasFocus()+' '+document.visibilityState+' bilderInEinerSekunde='+window.__bild") + " WebView Fokus=" + h[0] + " Fenster=" + h[1] + " IMM aktiv=" + h[2]); js("window.__bild=9999;true");
        StringBuilder b = new StringBuilder(); for (String z : sh("dumpsys input_method").split("\\n")) if (z.matches(".*(mInputShown|mBoundToMethod|mCurClient=|mServedView=|mServedInputConnection=|mInputStarted|mInputViewStarted|mIsInputViewShown|mStartedInputConnection|mNextServedView|mCurSeq|mRestartOnNextWindowFocus|mActive=).*")) b.append(z.trim()).append(" | ");
        for (int p = 0; p < b.length() && p < 6000; p += 3000) Log.i("WFP-Geraete", "IMM " + b.substring(p, Math.min(b.length(), p + 3000)));
        String[] h2 = sh("dumpsys input_method").split("\\n"); List<String> st = new ArrayList<>(); for (int i = 0; i < h2.length; i++) if (h2[i].contains("StartInput #")) { StringBuilder e = new StringBuilder(h2[i].trim()); for (int k = 1; k <= 7 && i + k < h2.length && !h2[i + k].contains("StartInput #"); k++) e.append(' ').append(h2[i + k].trim()); st.add(e.substring(0, Math.min(420, e.length()))); }
        for (String e : st.subList(Math.max(0, st.size() - 4), st.size())) Log.i("WFP-Geraete", "START " + e); Log.i("WFP-Geraete", "UHR jetzt " + sh("date +%H:%M:%S.%3N"));
        String l = js("__l.slice(-45).join(' | ')"); for (int p = 0; p < l.length(); p += 3000) Log.i("WFP-Geraete", "SPUR " + l.substring(p, Math.min(l.length(), p + 3000)));
    }
    private void foto(String name) throws Exception {
        android.graphics.Bitmap b = instr.getUiAutomation().takeScreenshot(), k = android.graphics.Bitmap.createScaledBitmap(b.copy(android.graphics.Bitmap.Config.ARGB_8888, false), b.getWidth() * 2 / 5, b.getHeight() * 2 / 5, true); java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); k.compress(android.graphics.Bitmap.CompressFormat.JPEG, 45, o);
        String t = android.util.Base64.encodeToString(o.toByteArray(), android.util.Base64.NO_WRAP); for (int p = 0, n = 0; p < t.length(); p += 3000, n++) Log.i("WFP-Geraete", "FOTO " + name + " " + n + " " + t.substring(p, Math.min(t.length(), p + 3000)));
    }
    private String feldLage(String feld) throws Exception { return js("(()=>{const e=" + feld + ",r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),a=document.activeElement;return 'Wert='+JSON.stringify(e.value)+' aktiv='+(a&&(a.id||a.title||a.tagName))+' aktivIstFeld='+(a===e)+' Mitte trifft='+(t&&(t.id||t.title||t.className||t.tagName))+' Feld '+[r.left,r.top,r.right,r.bottom].map(Math.round)+' Seite '+innerWidth+'x'+innerHeight})()"); }
    private boolean mitFinger(char c) throws Exception {
        for (String d : new String[]{String.valueOf(c), String.valueOf(c).toUpperCase()}) { androidx.test.uiautomator.UiObject2 t = geraet.findObject(androidx.test.uiautomator.By.desc(d)); if (t != null && t.getVisibleBounds().height() > 40) { android.graphics.Rect r = t.getVisibleBounds(); sh("input tap " + r.centerX() + " " + r.centerY()); return true; } }
        int[] m = new int[3]; instr.runOnMainSync(() -> { View w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationOnScreen(o); m[0] = o[1] + w.getHeight(); m[1] = w.getWidth(); }); int unten = geraet.getDisplayHeight() - 126, h = unten - m[0]; if (h < 350) return false;
        // Google-Tastatur: Vorschlagszeile, vier Buchstabenreihen; Reihe 2 um eine halbe Taste, Reihe 3 um anderthalb versetzt
        String[] reihen = {"qwertyuiop", "asdfghjkl", "zxcvbnm"}; float zeile = h / 4.85f, taste = m[1] / 10f;
        for (int z = 0; z < 3; z++) { int p = reihen[z].indexOf(c); if (p >= 0) { int x = Math.round(taste * (p + .5f + new float[]{0, .5f, 1.5f}[z])), y = Math.round(m[0] + zeile * (z + 1.35f)); sh("input tap " + x + " " + y); return true; } }
        return false;
    }
    /** MESSUNG: Copilot und Formular mit der Google-Tastatur, mit und ohne sichtbare Bildschirmtastatur (ohne = wie DeX mit angeschlossener Tastatur). */
    @Test public void googleTastatur() throws Exception {
        for (int runde = 0; runde < 3; runde++) for (int zeigen : new int[]{0, 1}) for (boolean copilot : new boolean[]{true, false}) {
            sh("settings put secure show_ime_with_hard_keyboard " + zeigen); Thread.sleep(700); String wo = (copilot ? "Copilot" : "Formular") + " Bildschirmtastatur=" + (zeigen == 1 ? "an" : "aus") + " Runde " + runde, kurz = (copilot ? "C" : "F") + zeigen;
            try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
                starte(s); js(MESSER); String feld;
                if (copilot) { js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(800); feld = "document.getElementById('cp-feld')"; }
                else { js("document.querySelector('[data-dok-groesser]').click();document.querySelector('#seiten>.seite[data-i=\"1\"]').scrollIntoView();true"); Thread.sleep(1500); feld = "document.querySelector('#seiten input[title=\"Name1\"]')"; }
                String vor = feldLage(feld); tipp(feld); Thread.sleep(1500); boolean da = tastaturSichtbar(4); Log.i("WFP-Geraete", "BEFUND " + wo + " · vor " + vor + " · nach Tipp 1 (Tastatur " + (da ? "offen" : "zu") + ") " + feldLage(feld)); if (runde == 0) foto(kurz + "-nach-Tipp");
                if (zeigen == 1 && !da) { tipp(feld); Thread.sleep(1500); Log.i("WFP-Geraete", "BEFUND " + wo + " · nach Tipp 2 " + tastaturSichtbar(6) + " " + feldLage(feld)); }
                String sh1 = sh("input text abc"); Thread.sleep(1500); Log.i("WFP-Geraete", "BEFUND " + wo + " · Taste wie angeschlossen „abc“ " + sh1 + " → " + feldLage(feld));
                if (zeigen == 1) { StringBuilder g = new StringBuilder(); for (char c : "abcdef".toCharArray()) { g.append(mitFinger(c) ? c : '-'); Thread.sleep(350); } Thread.sleep(1200); Log.i("WFP-Geraete", "BEFUND " + wo + " · Finger auf Tasten „" + g + "“ → " + feldLage(feld)); }
                if (runde == 0) foto(kurz + "-am-Ende");
                // wie im alten Lauf: Fokus weg, leeren, neu antippen, eine Taste
                js("document.activeElement.blur();true"); Thread.sleep(700); js("(()=>{const e=" + feld + ";e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})();true"); Thread.sleep(300); tipp(feld); Thread.sleep(300); String nach = feldLage(feld); sh("input text a"); Thread.sleep(1600); Log.i("WFP-Geraete", "BEFUND " + wo + " · Ablauf des alten Laufs: vor der Taste " + nach + " danach " + feldLage(feld));
                if (runde == 0) lage(wo);
            } catch (Throwable x) { Log.i("WFP-Geraete", "BEFUND " + wo + " ABGEBROCHEN " + String.valueOf(x.getMessage()).replace('\n', ' ')); }
        }
    }
}
