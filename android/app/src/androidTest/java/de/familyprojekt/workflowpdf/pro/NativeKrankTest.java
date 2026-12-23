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
@org.junit.FixMethodOrder(org.junit.runners.MethodSorters.NAME_ASCENDING)
public final class NativeKrankTest {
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
    private boolean mitFinger(char c) throws Exception {
        for (String d : new String[]{String.valueOf(c), String.valueOf(c).toUpperCase()}) { androidx.test.uiautomator.UiObject2 t = geraet.findObject(androidx.test.uiautomator.By.desc(d)); if (t != null && t.getVisibleBounds().height() > 40) { android.graphics.Rect r = t.getVisibleBounds(); sh("input tap " + r.centerX() + " " + r.centerY()); return true; } }
        int[] m = new int[3]; instr.runOnMainSync(() -> { View w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationOnScreen(o); m[0] = o[1] + w.getHeight(); m[1] = w.getWidth(); }); int unten = geraet.getDisplayHeight() - 126, h = unten - m[0]; if (h < 350) return false;
        // Google-Tastatur: Vorschlagszeile, vier Buchstabenreihen; Reihe 2 um eine halbe Taste, Reihe 3 um anderthalb versetzt
        String[] reihen = {"qwertyuiop", "asdfghjkl", "zxcvbnm"}; float zeile = h / 4.85f, taste = m[1] / 10f;
        for (int z = 0; z < 3; z++) { int p = reihen[z].indexOf(c); if (p >= 0) { int x = Math.round(taste * (p + .5f + new float[]{0, .5f, 1.5f}[z])), y = Math.round(m[0] + zeile * (z + 1.35f)); sh("input tap " + x + " " + y); return true; } }
        return false;
    }
    private static final String N1 = "document.getElementById('n1')", N2 = "document.getElementById('n2')", NAME = "document.querySelector('#seiten input[title=\"Name1\"]')", CP = "document.getElementById('cp-feld')";
    private void felder() throws Exception { js("(()=>{for(const [k,o] of [['n1',10],['n2',190]]){const n=document.createElement('textarea');n.id=k;n.autocapitalize='off';n.style.cssText='position:fixed;top:50px;left:'+o+'px;width:160px;height:44px;z-index:99999;font-size:18px';document.body.append(n)}})();true"); }
    private boolean verbunden() { boolean[] b = new boolean[1]; instr.runOnMainSync(() -> b[0] = ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).isAcceptingText()); return b[0]; }
    private boolean offen() { boolean[] b = new boolean[1]; instr.runOnMainSync(() -> { androidx.core.view.WindowInsetsCompat i = androidx.core.view.ViewCompat.getRootWindowInsets(app.getWindow().getDecorView()); b[0] = i != null && i.isVisible(androidx.core.view.WindowInsetsCompat.Type.ime()); }); return b[0]; }
    /** Tipp, bei dem die WebView Android nichts melden kann; nach 450 ms ist der Dienst wieder da, die Meldung aber verpasst. */
    private void krankerTipp(String feld) throws Exception { js("(" + feld + ").scrollIntoView({block:'center'});true"); Thread.sleep(300); KrankRunner.krank = true; try { tippSchnell(feld); Thread.sleep(400); } finally { KrankRunner.krank = false; } }
    private void tippSchnell(String feld) throws Exception { String[] xy = js("(()=>{const r=(" + feld + ").getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "").split(","); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); }
    private String wert(String feld) throws Exception { return js("(" + feld + ").value").replace("\"", ""); }
    private void taste(String t) throws Exception { sh("am broadcast -a " + ProbeTastatur.TIPPEN + " --es t " + t); }
    private void melde(String fall, boolean hilfe, boolean gut, String mehr) { Log.i("WFP-Geraete", "FALL " + fall + " · Hilfe " + (hilfe ? "an" : "aus") + " · " + (gut ? "GUT" : "SCHLECHT") + " · " + mehr + " · erneuert=" + de.familyprojekt.fenster.TastaturHilfe.erneuert + " gezeigt=" + de.familyprojekt.fenster.TastaturHilfe.gezeigt); }
    private void hilfe(boolean an) { de.familyprojekt.fenster.TastaturHilfe.modus = an ? 1 : 0; de.familyprojekt.fenster.TastaturHilfe.erneuert = 0; de.familyprojekt.fenster.TastaturHilfe.gezeigt = 0; }
    private interface Lauf { void los(ActivityScenario<MainActivity> s, boolean an) throws Exception; }
    private void je(String fall, int runden, Lauf l) throws Exception {
        for (int r = 0; r < runden; r++) for (boolean an : new boolean[]{false, true}) try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { hilfe(an); starte(s); felder(); Thread.sleep(800); l.los(s, an); }
            catch (Throwable x) { Log.i("WFP-Geraete", "FALL " + fall + " · Hilfe " + (an ? "an" : "aus") + " · ABGEBROCHEN " + String.valueOf(x.getMessage()).replace('\n', ' ')); }
            finally { KrankRunner.krank = false; }
    }
    @Test public void a_krankNachErstemTipp() throws Exception {
        pruefTastatur(); String[] f = {N1, NAME, CP}, n = {"nacktes Feld", "Formular", "Copilot"};
        for (int k = 0; k < 3; k++) { String feld = f[k], name = "1 erster Tipp krank, " + n[k]; int kk = k;
            je(name, 4, (s, an) -> { if (kk == 2) { js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(800); }
                int v = KrankRunner.verweigert; krankerTipp(feld); Thread.sleep(3500); boolean verb = verbunden(), auf = offen(); String zwei = ""; if (!auf) { tippSchnell(feld); Thread.sleep(3500); zwei = " · nach Tipp 2 verbunden=" + verbunden() + " offen=" + offen(); }
                taste("A"); boolean da = bis("(" + feld + ").value==='A'", 6); melde(name, an, da && zwei.isEmpty(), "verweigert=" + (KrankRunner.verweigert - v) + " nach Tipp 1 verbunden=" + verb + " offen=" + auf + zwei + " Buchstabe " + (da ? "da" : "FEHLT")); }); }
    }
    @Test public void b_offenOhneVerbindung() throws Exception {
        pruefTastatur(); je("5 Tastatur offen ohne Verbindung, Tipp ins andere Feld", 6, (s, an) -> {
            de.familyprojekt.fenster.TastaturHilfe.modus = 0; krankerTipp(N1); Thread.sleep(1500); tippSchnell(N1); Thread.sleep(3500); boolean o1 = offen(), v1 = verbunden(); hilfe(an);
            krankerTipp(N2); Thread.sleep(3000); boolean v2 = verbunden(), o2 = offen(); taste("B"); boolean da = bis(N2 + ".value==='B'", 6); melde("5 Tastatur offen ohne Verbindung, Tipp ins andere Feld", an, da, "davor offen=" + o1 + " verbunden=" + v1 + " danach offen=" + o2 + " verbunden=" + v2 + " Buchstabe " + (da ? "da" : "FEHLT")); });
    }
    @Test public void c_gesund() throws Exception {
        pruefTastatur(); je("2 gesund, 12 Tipps und 4 Umbauten", 5, (s, an) -> { String soll1 = "", soll2 = ""; boolean gut = true; int[] tipps = {0};
            for (int i = 0; i < 12; i++) { boolean eins = i % 2 == 0; tippSchnell(eins ? N1 : N2); tastaturSichtbar(8); tipps[0]++; Thread.sleep(1400); String t = String.valueOf((char) ('A' + i)); taste(t); if (eins) soll1 += t; else soll2 += t; if (!bis(N1 + ".value==='" + soll1 + "'&&" + N2 + ".value==='" + soll2 + "'", 8)) { gut = false; Log.i("WFP-Geraete", "STELLE " + i + " Taste " + t + " n1=" + wert(N1) + " n2=" + wert(N2) + " aktiv=" + js("document.activeElement?.id") + " offen=" + offen() + " verbunden=" + verbunden()); break; }
                if (i == 3) geraet.setOrientationLeft(); if (i == 5) geraet.setOrientationNatural(); if (i == 7) sh("wm size 1080x1848"); if (i == 9) sh("wm size reset"); if (i % 2 == 1 && i > 2 && i < 10) Thread.sleep(1800); }
            melde("2 gesund, 12 Tipps und 4 Umbauten", an, gut && de.familyprojekt.fenster.TastaturHilfe.erneuert == 0, "Tipps " + tipps[0] + " n1=" + wert(N1) + " n2=" + wert(N2)); });
    }
    @Test public void d_selbstGeschlossen() throws Exception {
        pruefTastatur(); je("4 selbst geschlossen", 5, (s, an) -> { tippSchnell(N1); boolean auf = tastaturSichtbar(8); sh("input keyevent 4"); Thread.sleep(3000); boolean zu1 = !offen();
            sh("input tap " + geraet.getDisplayWidth() / 2 + " " + geraet.getDisplayHeight() * 3 / 5); Thread.sleep(2500); boolean zu2 = !offen(); geraet.setOrientationLeft(); Thread.sleep(3000); boolean zu3 = !offen(); geraet.setOrientationNatural();
            melde("4 selbst geschlossen", an, auf && zu1 && zu2 && zu3, "ging auf=" + auf + " bleibt zu=" + zu1 + " nach Tipp daneben zu=" + zu2 + " nach Drehen zu=" + zu3); });
    }
    @Test public void e_wortMitGboard() throws Exception {
        sh("ime reset"); Thread.sleep(1500); for (boolean krank : new boolean[]{false, true}) { String name = "3 Google-Tastatur, angefangenes Wort" + (krank ? ", erster Tipp krank" : ", gesund");
            je(name, 5, (s, an) -> { if (krank) krankerTipp(N1); else tippSchnell(N1); Thread.sleep(3500); if (!offen()) { tippSchnell(N1); Thread.sleep(3000); }
                StringBuilder g = new StringBuilder(); for (char c : "hal".toCharArray()) { g.append(mitFinger(c) ? c : '-'); Thread.sleep(350); } Thread.sleep(400); String mitte = wert(N1);
                String[] xy = js("(()=>{const r=" + N1 + ".getBoundingClientRect();return (r.right-12)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "").split(","); int[] o = new int[2]; instr.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); sh("input tap " + (o[0] + Math.round(Float.parseFloat(xy[0]))) + " " + (o[1] + Math.round(Float.parseFloat(xy[1])))); Thread.sleep(1600);
                for (char c : "lo".toCharArray()) { g.append(mitFinger(c) ? c : '-'); Thread.sleep(350); } Thread.sleep(900); String w = wert(N1); melde(name, an, w.equalsIgnoreCase("hallo"), "getippt " + g + ", nach drei Tasten „" + mitte + "“, am Ende „" + w + "“"); }); }
    }
}
