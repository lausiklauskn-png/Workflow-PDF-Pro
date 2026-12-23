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
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final UiDevice g = UiDevice.getInstance(in); private MainActivity app; private boolean eigen;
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
        if (eigen) { sh("am broadcast -a " + NacktesFenster.LEEREN); Thread.sleep(700); g.click(g.getDisplayWidth() / 2, 300); Thread.sleep(1200); return; }
        js("document.activeElement.blur();true"); Thread.sleep(700); js("(()=>{const e=" + feld + ";e.value='';e.dispatchEvent(new Event('input',{bubbles:true}))})();true"); Thread.sleep(300); antippen(feld);
    }
    private interface Tun { void los() throws Exception; }
    private void reihe(String wo, String feld, int minuten) throws Exception {
        String[] name = { "schmal", "schmal zurück", "quadratisch", "quadratisch zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück", "gedreht", "gedreht zurück" };
        Tun[] tun = { () -> sh("wm size 1080x1848"), () -> sh("wm size reset"), () -> sh("wm size 1848x1800"), () -> sh("wm size reset"), g::setOrientationLeft, g::setOrientationNatural };
        java.util.TreeMap<String, int[]> z = new java.util.TreeMap<>(); long ende = System.nanoTime() + TimeUnit.MINUTES.toNanos(minuten); int spuren = 0; java.io.File bild = new java.io.File(in.getTargetContext().getFilesDir(), "mess.png");
        while (System.nanoTime() < ende) {
            leeren(feld); String soll = ""; if (!wert(feld).isEmpty()) { Log.i("WFP-Geraete", "LEEREN misslungen: " + wert(feld)); continue; }
            for (int i = 0; i < name.length && System.nanoTime() < ende; i++) {
                String b = String.valueOf((char) ('a' + i)); soll += b; int[] k = z.computeIfAbsent(name[i], x -> new int[4]); k[0]++;
                Log.i("WFP-Geraete", "--- " + b + " " + name[i]); String aus = sh("input text " + b); tun[i < 4 ? i : 4 + i % 2].los(); Thread.sleep(1600);
                String da = wert(feld);
                if (!da.equals(soll)) {
                    boolean gleich = da.length() == soll.length(); if (gleich) k[2]++; else k[1]++; Thread.sleep(6000); String spaeter = wert(feld); if (!gleich && spaeter.length() == soll.length()) k[3]++;
                    Log.i("WFP-Geraete", (gleich ? "VERSCHOBEN " : "VERLOREN ") + wo + " · " + name[i] + ": soll " + soll + " ist " + da + ", 6 s später " + spaeter + " input=[" + aus + "]");
                    if (!gleich && spuren++ < 12) {
                        if (!eigen) { String l = js("__l.slice(-40).join(' | ')"); for (int p = 0; p < l.length(); p += 3000) Log.i("WFP-Geraete", "SPUR " + l.substring(p, Math.min(l.length(), p + 3000))); }
                        String[] l = sh("logcat -d -v time -t 900").split("\n"); int n = 0; for (String x : l) if (x.matches(".*(InputDispatcher|InputManager|WindowManager|InputMethod|LatinIME|TASTE|--- |ANR|ImeTracker|ImeAdapter|cr_Ime|Choreographer|input focus|Focus).*") && n++ < 70) Log.i("WFP-Geraete", "SYS " + x.substring(0, Math.min(230, x.length())));
                    }
                    break;
                }
                g.takeScreenshot(bild, 0.5f, 80);
            }
            sh("wm size reset"); g.setOrientationNatural(); Thread.sleep(900);
        }
        StringBuilder t = new StringBuilder(); z.forEach((n, k) -> t.append(" · ").append(n).append(": ").append(k[1]).append(" verloren (").append(k[3]).append(" kamen später), ").append(k[2]).append(" verschoben von ").append(k[0])); Log.i("WFP-Geraete", "ERGEBNIS " + wo + t);
    }
    private boolean offen(int sek) throws Exception { long e = System.nanoTime() + TimeUnit.SECONDS.toNanos(sek); do { if (sh("dumpsys input_method").contains("mInputShown=true")) return true; Thread.sleep(150); } while (System.nanoTime() < e); return false; }
    /** Frischer Start, einmal ins Feld tippen: geht die Tastatur des Systems auf? Nichts wird umgeschaltet. */
    @Test public void erstesAntippen() throws Exception {
        Assume.assumeTrue("nur im Messlauf", "erst".equals(InstrumentationRegistry.getArguments().getString("ort"))); java.util.TreeMap<String, int[]> z = new java.util.TreeMap<>();
        for (int i = 0; i < 45; i++) for (String art : new String[]{"Suchfeld sofort", "nackt sofort", "Suchfeld nach 8 s", "eigenes Fenster"}) {
            boolean e = art.startsWith("eigen"), da, zwei = false; String mehr = "";
            if (e) {
                sh("am start -W -n " + in.getContext().getPackageName() + "/" + NacktesFenster.class.getName()); Thread.sleep(3500); g.click(g.getDisplayWidth() / 2, 300); da = offen(8);
                if (!da) { mehr = zeilen(); g.click(g.getDisplayWidth() / 2, 300); zwei = offen(8); } sh("am broadcast -a " + NacktesFenster.ZU); Thread.sleep(1200);
            } else try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
                if (art.equals("copilot")) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:300,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Tippprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(1500); js(MESSER);
                    js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30);
                } else { s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90); if (art.startsWith("nackt")) js("(()=>{const n=document.createElement('textarea');n.id='nackt';n.style.cssText='position:fixed;left:20px;top:140px;width:200px;height:40px;z-index:99999;font-size:18px';document.body.append(n)})();true"); }
                Thread.sleep(art.contains("8 s") ? 8000 : 1300); js("window.__t=[];for(const t of ['pointerdown','pointerup','pointercancel','click','focusin','focusout','resize'])addEventListener(t,x=>__t.push(Math.round(performance.now()%100000)+' '+t+' '+(x.target?.id||x.target?.tagName||'')),true);true");
                String feld = art.startsWith("nackt") ? "document.getElementById('nackt')" : "document.getElementById('bibSuche')"; String vorher = js("document.activeElement?.id||document.activeElement?.tagName"); antippen(feld); da = offen(8);
                if (!da) { boolean[] h = new boolean[3]; in.runOnMainSync(() -> { android.webkit.WebView w = app.getBridge().getWebView(); h[0] = w.hasFocus(); h[1] = w.hasWindowFocus(); h[2] = ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).isActive(w); }); mehr = " WebView Fokus=" + h[0] + " Fenster=" + h[1] + " aktiv=" + h[2] + " feld=" + js("(()=>{const e=" + feld + ",r=e.getBoundingClientRect();return [document.activeElement===e,Math.round(r.top),Math.round(r.width)].join()})()") + " vorher=" + vorher + " Seite " + js("__t.join(' | ')") + zeilen(); antippen(feld); zwei = offen(8); }
            }
            int[] k = z.computeIfAbsent(art, x -> new int[2]); k[0]++; if (!da) { k[1]++; Log.i("WFP-Geraete", "ZU " + i + " " + art + " zweiterTipp=" + zwei + mehr); }
        }
        z.forEach((n, k) -> Log.i("WFP-Geraete", "ERGEBNIS " + n + ": beim ersten Antippen zu " + k[1] + " von " + k[0]));
    }
    private String zeilen() throws Exception { int n = 0; for (String x : sh("logcat -d -v time -t 500").split("\n")) if (x.matches(".*(InputMethod|ImeTracker|ImeAdapter|cr_Ime|TASTE|InputDispatcher|ImeBackDispatcher|InsetsController|LatinIME|Focus).*") && n++ < 45) Log.i("WFP-Geraete", "SYS " + x.substring(0, Math.min(260, x.length()))); return ""; }
    @Test public void zurueckdrehen() throws Exception {
        String ort = InstrumentationRegistry.getArguments().getString("ort"); int min = Integer.parseInt(InstrumentationRegistry.getArguments().getString("min", "30")); Assume.assumeTrue("nur im Messlauf", ort != null && !ort.equals("erst"));
        if (ort.equals("eigen")) {
            eigen = true; sh("am start -W -n " + in.getContext().getPackageName() + "/" + NacktesFenster.class.getName()); Thread.sleep(4000);
            try { reihe("eigenes nacktes Fenster", "", min); } finally { sh("wm size reset"); g.setOrientationNatural(); g.unfreezeRotation(); } return;
        }
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:300,width:240,height:28});}await __wfpdf.importDateien([new File([await pdf.save()],'Tippprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(1500); js(MESSER);
            in.runOnMainSync(() -> { Window w = app.getWindow(); Window.Callback alt = w.getCallback(); w.setCallback((Window.Callback) java.lang.reflect.Proxy.newProxyInstance(getClass().getClassLoader(), new Class<?>[]{Window.Callback.class}, (p, m, a) -> { if (m.getName().equals("dispatchKeyEvent")) { KeyEvent k = (KeyEvent) a[0]; Log.i("WFP-Geraete", "TASTE am Fenster " + (k.getAction() == 0 ? "ab " : "auf ") + k.getKeyCode()); } if (m.getName().equals("onWindowFocusChanged")) Log.i("WFP-Geraete", "TASTE Fokus " + a[0]); try { return m.invoke(alt, a); } catch (java.lang.reflect.InvocationTargetException x) { throw x.getCause(); } })); });
            String feld;
            if (ort.equals("formular")) { js("document.querySelector('[data-dok-groesser]').click();true"); Thread.sleep(500); js("document.querySelector('#seiten>.seite[data-i=\"1\"]').scrollIntoView();document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); Thread.sleep(900); feld = "document.querySelector('#seiten input[title=\"Name1\"]')"; }
            else if (ort.equals("copilot")) { js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(800); feld = "document.getElementById('cp-feld')"; }
            else { js("(()=>{document.getElementById('edZurueck').click();const n=document.createElement('textarea');n.id='nackt';n.style.cssText='position:fixed;left:20px;top:140px;width:200px;height:40px;z-index:99999;font-size:18px';document.body.append(n)})();true"); Thread.sleep(1500); feld = "document.getElementById('nackt')"; }
            reihe(ort, feld, min);
        } finally { sh("wm size reset"); g.setOrientationNatural(); g.unfreezeRotation(); }
    }
}
