package de.familyprojekt.workflowpdf.pro;

import android.util.Log;
import android.view.KeyEvent;
import android.view.Window;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** MESSUNG: „input text“, dann sofort zurückdrehen (genau die Folge der Geräteprobe). Wo geht ein Buchstabe verloren: App oder auch nacktes Feld? */
@RunWith(AndroidJUnit4.class)
public final class NativeTippenMessTest {
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final UiDevice g = UiDevice.getInstance(in); private MainActivity app; private boolean eigen, finger, fenster; private int aufgabe, nach;
    private String sh(String b) throws Exception { return g.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception { CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>(); in.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); })); assertTrue("WebView antwortet nicht", f.await(60, TimeUnit.SECONDS)); return w.get(); }
    private void warte(String code, int s) throws Exception { long e = System.nanoTime() + TimeUnit.SECONDS.toNanos(s); while (!"true".equals(js(code))) { if (System.nanoTime() > e) fail("Zeit abgelaufen: " + code); Thread.sleep(150); } }
    private static final String MESSER = "(()=>{if(window.__l)return;window.__l=[];window.__z={};const n=new WeakMap();let k=0;const id=e=>{if(!e)return '-';if(!n.has(e))n.set(e,++k);return (e.className==='wpp-bruecke'?'B':e.id==='nackt'?'N':e.id==='cp-feld'?'C':'F')+n.get(e)};const z=(...a)=>{const q=a[0].split(' ')[0];__z[q]=(__z[q]||0)+1;__l.push(Math.round(performance.now()%1000000)+' '+a.join(' '));if(__l.length>400)__l.shift()};"
        + "const o=HTMLInputElement.prototype.setSelectionRange;HTMLInputElement.prototype.setSelectionRange=function(a,b,d){const r=o.call(this,a,b,d);z('SETZEN',id(this),a,b,JSON.stringify(this.value),'->',this.selectionStart);return r};"
        + "for(const E of [HTMLInputElement,HTMLTextAreaElement]){const v=Object.getOwnPropertyDescriptor(E.prototype,'value');Object.defineProperty(E.prototype,'value',{configurable:true,get(){return v.get.call(this)},set(x){const w=v.get.call(this);v.set.call(this,x);if(this.matches('#seiten input,.wpp-bruecke,#nackt,#cp-feld'))z('WERT',id(this),JSON.stringify(w),'->',JSON.stringify(x),'marke',this.selectionStart)}});}"
        + "for(const t of ['keydown','beforeinput','input','compositionstart','compositionupdate','compositionend','focusin','focusout'])document.addEventListener(t,e=>{if(e.target&&'value'in e.target)z(t,id(e.target),e.key||e.inputType||'',e.data==null?'':JSON.stringify(e.data),JSON.stringify(e.target.value),'marke',e.target.selectionStart,e.target.selectionEnd)},true);"
        + "document.addEventListener('selectionchange',()=>{const e=document.activeElement;if(e&&'selectionStart'in e)z('marke',id(e),e.selectionStart,e.selectionEnd)});addEventListener('resize',()=>z('resize',innerWidth+'x'+innerHeight),true);new MutationObserver(()=>z('neu gezeichnet')).observe(document.getElementById('seiten'),{childList:true});})();true";
    private void antippen(String feld) throws Exception {
        String[] p = js("(()=>{const e=" + feld + ";e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "").split(","); Thread.sleep(300);
        int[] o = new int[2]; in.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o)); sh("input tap " + (o[0] + Math.round(Float.parseFloat(p[0]))) + " " + (o[1] + Math.round(Float.parseFloat(p[1])))); Thread.sleep(1200);
    }
    /** Wert des Feldes; das eigene nackte Fenster läuft in einem anderen Prozess und meldet ihn über das Protokoll. */
    private String wert(String feld) throws Exception {
        if (!eigen) { String z = js("(" + feld + ")?.value"); return z.length() > 1 ? z.substring(1, z.length() - 1) : z; }
        String nr = String.valueOf(System.nanoTime()); sh("am broadcast -a " + NacktesFenster.FRAGE + " --es n " + nr);
        for (int i = 0; i < 40; i++) { for (String z : sh("logcat -d -v raw -s WFP-Nackt:I").split("\n")) if (z.startsWith("WERT " + nr + " ")) return z.substring(z.indexOf('[') + 1, z.lastIndexOf(']')); Thread.sleep(100); }
        return "keine Antwort";
    }
    private void leeren(String feld) throws Exception {
        if (eigen) { sh("am broadcast -a " + NacktesFenster.LEEREN); Thread.sleep(700); if (fenster) g.click(900, 330); else g.click(g.getDisplayWidth() / 2, 300); Thread.sleep(1200); return; }
        js("document.activeElement.blur();true"); Thread.sleep(700); js("(()=>{const e=" + feld + ";e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})();true"); Thread.sleep(300); antippen(feld);
    }
    /** Mit dem Finger auf die Taste der Systemtastatur (LatinIME, oberste Reihe), Lage aus der sichtbaren Kante der Web-Ansicht gerechnet. */
    private boolean tippeTaste(int i) throws Exception {
        int[] m = new int[4]; for (int v = 0; v < 60; v++) { in.runOnMainSync(() -> { android.view.View w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationOnScreen(o); m[0] = o[0]; m[1] = o[1] + w.getHeight(); m[2] = w.getWidth(); android.graphics.Rect r = new android.graphics.Rect(); app.getWindow().getDecorView().getGlobalVisibleRect(r); m[3] = r.bottom; }); if (m[3] - m[1] > 350) break; Thread.sleep(100); }
        if (m[3] - m[1] <= 350) { Log.i("WFP-Geraete", "KEINE TASTATUR " + java.util.Arrays.toString(m)); return false; }
        int unten = m[3] - (m[3] > m[2] ? 126 : 0), x = m[0] + m[2] * (2 * i + 1) / 20, y = m[1] + 105 + (unten - m[1] - 105) / 8; sh("input tap " + x + " " + y); return true;
    }
    /** Fenster ziehen: sechs Größen dicht hintereinander, wie mit der Maus am Rand. */
    private void ziehen(boolean kleiner) throws Exception { for (int i = 1; i <= 6; i++) { int t = kleiner ? i : 6 - i; sh("am task resize " + aufgabe + " 200 150 " + (2100 - 170 * t) + " " + (1450 - 90 * t)); } }
    private void frei(String komponente) throws Exception {
        sh("settings put global enable_freeform_support 1"); sh("settings put global force_resizable_activities 1"); sh("wm size 2560x1600"); sh("wm density 240"); Thread.sleep(2500);
        sh("am start -n " + komponente + " --windowingMode 5"); Thread.sleep(2500); if (eigen) { for (String z : sh("logcat -d -v raw -s WFP-Nackt:I").split("\\n")) if (z.startsWith("AUFGABE ")) aufgabe = Integer.parseInt(z.substring(8).trim()); } else aufgabe = app.getTaskId();
        sh("am task resize " + aufgabe + " 200 150 2100 1450"); Thread.sleep(2000); String d = sh("dumpsys activity activities"); Log.i("WFP-Geraete", "ERGEBNIS freies Fenster: " + (d.contains("mode=freeform") || d.contains("windowingMode=freeform") || d.contains("mWindowingMode=freeform")) + (eigen ? "" : " multi=" + app.isInMultiWindowMode() + " Seite " + js("innerWidth+'x'+innerHeight")));
        fenster = true;
    }
    private interface Tun { void los() throws Exception; }
    private void reihe(String wo, String feld, int minuten) throws Exception {
        String[] name = { "schmal", "schmal zurück", "quadratisch", "quadratisch zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück" };
        Tun[] tun = { () -> sh("wm size 1080x1848"), () -> sh("wm size reset"), () -> sh("wm size 1848x1800"), () -> sh("wm size reset"), g::setOrientationLeft, g::setOrientationNatural };
        if (fenster) for (int i = 0; i < 12; i++) name[i] = i % 2 == 0 ? "Fenster kleiner" : "Fenster größer";
        java.util.TreeMap<String, int[]> z = new java.util.TreeMap<>(); long ende = System.nanoTime() + TimeUnit.MINUTES.toNanos(minuten); int spuren = 0; java.io.File bild = new java.io.File(in.getTargetContext().getFilesDir(), "mess.png");
        while (System.nanoTime() < ende) {
            leeren(feld); String soll = ""; if (!wert(feld).isEmpty()) { Log.i("WFP-Geraete", "LEEREN misslungen: " + wert(feld)); continue; }
            for (int i = 0; i < name.length && System.nanoTime() < ende; i++) {
                if (finger && i >= 10) break; String b = finger ? "" + "qwertyuiop".charAt(i) : String.valueOf((char) ('a' + i)); soll += b; int[] k = z.computeIfAbsent(name[i], x -> new int[4]); k[0]++;
                Log.i("WFP-Geraete", "--- " + b + " " + name[i]); String aus = ""; if (finger) { if (!tippeTaste(i)) { k[0]--; break; } } else if (nach == 0) aus = sh("input text " + b); if (fenster) ziehen(i % 2 == 0); else tun[i < 4 ? i : 4 + i % 2].los(); if (nach > 0) { Thread.sleep(nach); aus = sh("input text " + b); } Thread.sleep(1600);
                String da = wert(feld);
                if (finger) da = da.toLowerCase(java.util.Locale.ROOT); if (!da.equals(soll)) {
                    boolean gleich = da.length() == soll.length(); if (gleich) k[2]++; else k[1]++; Thread.sleep(6000); String spaeter = wert(feld); if (!gleich && spaeter.length() == soll.length()) k[3]++;
                    Log.i("WFP-Geraete", (gleich ? "VERSCHOBEN " : "VERLOREN ") + wo + " · " + name[i] + ": soll " + soll + " ist " + da + ", 6 s später " + spaeter + " input=[" + aus + "]");
                    if (spuren++ < 40) {
                        if (eigen) { int n = 0; String[] l = sh("logcat -d -v raw -s WFP-Nackt:I").split("\\n"); for (int q = Math.max(0, l.length - 1); q >= 0; q--) if (l[q].startsWith("SPUR ")) { Log.i("WFP-Geraete", l[q]); break; } } else { String l = js("__l.slice(-40).join(' | ')"); for (int p = 0; p < l.length(); p += 3000) Log.i("WFP-Geraete", "SPUR " + l.substring(p, Math.min(l.length(), p + 3000))); }
                    }
                    break;
                }
                g.takeScreenshot(bild, 0.5f, 80);
            }
            if (fenster) ziehen(false); else { sh("wm size reset"); g.setOrientationNatural(); } Thread.sleep(900);
        }
        StringBuilder t = new StringBuilder(); z.forEach((n, k) -> t.append(" · ").append(n).append(": ").append(k[1]).append(" verloren (").append(k[3]).append(" kamen später), ").append(k[2]).append(" verschoben von ").append(k[0])); Log.i("WFP-Geraete", "ERGEBNIS " + wo + " nach " + nach + " ms" + t);
    }
    @Test public void zurueckdrehen() throws Exception {
        String ort = InstrumentationRegistry.getArguments().getString("ort"); int min = Integer.parseInt(InstrumentationRegistry.getArguments().getString("min", "30")); Assume.assumeTrue("nur im Messlauf", ort != null);
        nach = Integer.parseInt(InstrumentationRegistry.getArguments().getString("nach", "0"));
        if (ort.startsWith("eigen")) {
            eigen = true; sh("am start -W -n " + in.getContext().getPackageName() + "/" + NacktesFenster.class.getName() + (ort.contains("langsam") ? " --ei bremse 700" : "")); Thread.sleep(4000); if (ort.contains("fenster")) frei(in.getContext().getPackageName() + "/" + NacktesFenster.class.getName());
            try { reihe("eigenes nacktes Fenster", "", min); } finally { sh("settings delete global enable_freeform_support"); sh("settings delete global force_resizable_activities"); sh("wm density reset"); sh("wm size reset"); g.setOrientationNatural(); g.unfreezeRotation(); } return;
        }
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:300,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Tippprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(1500); js(MESSER);
            in.runOnMainSync(() -> { Window w = app.getWindow(); Window.Callback alt = w.getCallback(); w.setCallback((Window.Callback) java.lang.reflect.Proxy.newProxyInstance(getClass().getClassLoader(), new Class<?>[]{Window.Callback.class}, (p, m, a) -> { if (m.getName().equals("dispatchKeyEvent")) { KeyEvent k = (KeyEvent) a[0]; Log.i("WFP-Geraete", "TASTE am Fenster " + (k.getAction() == 0 ? "ab " : "auf ") + k.getKeyCode()); } if (m.getName().equals("onWindowFocusChanged")) Log.i("WFP-Geraete", "TASTE Fokus " + a[0]); try { return m.invoke(alt, a); } catch (java.lang.reflect.InvocationTargetException x) { throw x.getCause(); } })); });
            if (ort.endsWith("-fenster")) { ort = ort.replace("-fenster", ""); frei(app.getPackageName() + "/" + MainActivity.class.getName()); }
            String feld; if (ort.endsWith("finger")) { finger = true; ort = ort.replace("-finger", ""); }
            if (ort.equals("formular")) { js("document.querySelector('[data-dok-groesser]').click();true"); Thread.sleep(500); js("document.querySelector('#seiten>.seite[data-i=\"1\"]').scrollIntoView();document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); Thread.sleep(900); feld = "document.querySelector('#seiten input[title=\"Name1\"]')"; }
            else if (ort.equals("copilot")) { js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(800); feld = "document.getElementById('cp-feld')"; }
            else { js("(()=>{document.getElementById('edZurueck').click();const n=document.createElement('textarea');n.id='nackt';n.style.cssText='position:fixed;left:20px;top:140px;width:200px;height:40px;z-index:99999;font-size:18px';document.body.append(n)})();true"); Thread.sleep(1500); feld = "document.getElementById('nackt')"; }
            reihe(ort, feld, min);
        } finally { sh("settings delete global enable_freeform_support"); sh("settings delete global force_resizable_activities"); sh("wm density reset"); sh("wm size reset"); g.setOrientationNatural(); g.unfreezeRotation(); }
    }
}
