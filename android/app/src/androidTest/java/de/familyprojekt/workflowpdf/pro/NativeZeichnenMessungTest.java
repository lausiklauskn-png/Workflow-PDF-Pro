package de.familyprojekt.workflowpdf.pro;

import static org.junit.Assert.assertTrue;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Messung auf Zuruf: Wie lange steht der Haupt-Faden, wenn das Fenster verdeckt, umgebaut und wieder gezeigt wird – mit unserer Seite (Scanner offen), mit leerer
 * Seite in derselben Web-Ansicht und ganz ohne Web-Ansicht? Hängt er in allen drei Fällen gleich, liegt es nicht an dem, was wir zeichnen.
 * Beim ersten langen Hänger je Fall schreibt sie auf, wo die Zeichen-Fäden stehen (nur Emulator, braucht su).
 */
@Messlauf
@RunWith(AndroidJUnit4.class)
public final class NativeZeichnenMessungTest {
    private static final String MARKE = "WFP-Messung";
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice geraet = UiDevice.getInstance(instr);
    private MainActivity app;
    /** -e stapel ja: bremst die App selbst mit, darum nie zusammen mit einem Vergleich der Zeiten. */
    private final boolean mitStapel = "ja".equals(InstrumentationRegistry.getArguments().getString("stapel"));
    private volatile boolean ende; private volatile long laengste; private volatile String fall = ""; private boolean lang;
    private final Map<String, Boolean> gestapelt = Collections.synchronizedMap(new LinkedHashMap<>());

    private String sh(String b) throws Exception { return geraet.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch fertig = new CountDownLatch(1); AtomicReference<String> wert = new AtomicReference<>();
        instr.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { wert.set(r); fertig.countDown(); }));
        assertTrue("WebView antwortet nicht", fertig.await(30, TimeUnit.SECONDS)); return wert.get();
    }
    private void warte(String code) throws Exception { long bis = SystemClock.uptimeMillis() + 90000; while (!"true".equals(js(code))) { assertTrue("Zeit abgelaufen: " + code, SystemClock.uptimeMillis() < bis); Thread.sleep(150); } }

    private void wachen() {
        Handler haupt = new Handler(Looper.getMainLooper());
        while (!ende) {
            CountDownLatch da = new CountDownLatch(1); long start = SystemClock.uptimeMillis(); haupt.postAtFrontOfQueue(da::countDown);
            try { while (!da.await(100, TimeUnit.MILLISECONDS)) { long w = SystemClock.uptimeMillis() - start; laengste = Math.max(laengste, w); if (w >= 4500 && !lang) { lang = true; Log.w(MARKE, "UEBER45 " + fall + " " + w + " ms und weiter"); } if (mitStapel && w > 1200 && gestapelt.put(fall, true) == null) stapel(fall, w); } } catch (InterruptedException e) { return; }
            long l = SystemClock.uptimeMillis() - start; if (l >= 5000) Log.w(MARKE, "UEBER5 " + fall + " " + l + " ms"); laengste = Math.max(laengste, l); lang = false; SystemClock.sleep(30);
        }
    }
    /** Alle Fäden der App, davon die zeichnenden: worauf wartet der Haupt-Faden? */
    private void stapel(String wo, long wartet) {
        try {
            String alles = sh("su 0 debuggerd -b " + android.os.Process.myPid()); int n = 0;
            for (String teil : alles.split("\n\n")) {
                String kopf = teil.trim().split("\n")[0]; if (!kopf.matches("(?s).*(RenderThread|GpuMain|InProcGpu|Viz|hwuiTask|Compositor|ToolWebView|WebViewCompos).*")) continue;
                StringBuilder s = new StringBuilder("STAPEL " + wo + " nach " + wartet + " ms: " + kopf); int z = 0;
                for (String zeile : teil.trim().split("\n")) if (zeile.trim().startsWith("#") && z++ < 16) s.append("\n  ").append(zeile.trim().replaceAll("\\(BuildId.*", ""));
                Log.w(MARKE, s.toString()); if (++n > 9) break;
            }
            if (n == 0) Log.w(MARKE, "STAPEL " + wo + " leer: " + alles.substring(0, Math.min(300, alles.length())));
            Log.w(MARKE, "FAEDEN " + wo + "\n" + sh("top -H -b -n 1 -m 14 -q -o PID,TID,%CPU,CMD,NAME"));
        } catch (Exception e) { Log.w(MARKE, "STAPEL " + wo + " ging nicht: " + e); }
    }
    private void vor() throws Exception {
        android.app.ActivityManager m = (android.app.ActivityManager) app.getSystemService(android.content.Context.ACTIVITY_SERVICE); int t = app.getTaskId();
        m.getAppTasks().stream().filter(a -> a.getTaskInfo().taskId == t).findFirst().orElseThrow().moveToFront();
    }
    private long schritt(String name, String hin, String zurueck) throws Exception {
        laengste = 0;
        sh("am start -a android.settings.SETTINGS"); Thread.sleep(900); sh(hin); Thread.sleep(1200); vor(); Thread.sleep(1500); sh(zurueck); Thread.sleep(1500);
        long l = laengste; Log.i(MARKE, "SCHRITT " + fall + " · " + name + " " + l + " ms"); return l;
    }

    private void messen(Map<String, List<Long>> werte) throws Exception {
        List<Long> l = werte.computeIfAbsent(fall, k -> new ArrayList<>());
        l.add(schritt("schmal", "wm size 1080x1848", "wm size reset"));
        l.add(schritt("quadratisch", "wm size 1848x1800", "wm size reset"));
        l.add(schritt("Schrift", "settings put system font_scale 1.3", "settings put system font_scale 1.0"));
        l.add(schritt("Anzeigegröße", "wm density 520", "wm density reset"));
    }

    @Test public void vergleich() throws Exception {
        Map<String, List<Long>> werte = new LinkedHashMap<>(); Thread w = new Thread(this::wachen, "WFP-Messung"); w.setDaemon(true); w.setPriority(Thread.MAX_PRIORITY); w.start();
        try {
            for (int runde = 0; runde < 1; runde++) try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
                s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.WPPCopilot&&window.WPPDokument&&window.PDFLib)");
                String css = InstrumentationRegistry.getArguments().getString("css64"); // Abhilfe zur Probe, ohne neue App
                if (css != null) assertTrue("true".equals(js("(()=>{const s=document.createElement('style');s.textContent=atob('" + css + "');document.head.append(s);return s.sheet.cssRules.length>0})()")));
                js("localStorage.setItem('wpp_ocr_v1','aus');window.__dok=0;(async()=>{const {PDFDocument,StandardFonts}=PDFLib,pdf=await PDFDocument.create(),f=await pdf.embedFont(StandardFonts.Helvetica);for(let i=0;i<8;i++){const p=pdf.addPage([595,842]);for(let z=0;z<40;z++)p.drawText('Erfundene Zeile '+z+' auf Seite '+(i+1),{x:60,y:780-z*18,size:12,font:f});}await __wfpdf.importDateien([new File([await pdf.save()],'Messung.pdf',{type:'application/pdf'})],null,{});window.__dok=1;})();true");
                warte("window.__dok===1&&document.getElementById('sc-ed').classList.contains('on')&&document.querySelectorAll('#seiten>.seite').length===8"); Thread.sleep(2500);
                fall = "Dokument"; messen(werte);
                js("window.__scan=0;(async()=>{__wfpdf.dlg.scanStarten('bibliothek');const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,800);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('ERFUNDEN',80,200);const b=await new Promise(r=>c.toBlob(r,'image/png'));await WFP.Scanner.hinzu([new File([b],'Foto.png',{type:'image/png'})]);window.__scan=1;})();true");
                warte("window.__scan===1"); Thread.sleep(1500);
                for (String f : new String[]{"Scanner", "Textseite", "leere Seite"}) {
                    fall = f; WebView v = app.getBridge().getWebView();
                    if (f.startsWith("leere")) instr.runOnMainSync(() -> v.loadUrl("about:blank"));
                    if (f.startsWith("Text")) { StringBuilder t = new StringBuilder("<!DOCTYPE html><meta name=viewport content='width=device-width'><body style='font:16px sans-serif;background:#fff'>"); for (int i = 0; i < 400; i++) t.append("<p>Erfundene Zeile ").append(i).append(" einer gewöhnlichen Textseite zum Vergleich.</p>"); instr.runOnMainSync(() -> v.loadDataWithBaseURL(null, t.toString(), "text/html", "utf-8", null)); }
                    Thread.sleep(2500); messen(werte);
                }
            }
        } finally { ende = true; sh("wm size reset"); sh("wm density reset"); sh("settings put system font_scale 1.0"); }
        for (Map.Entry<String, List<Long>> e : werte.entrySet()) { List<Long> l = new ArrayList<>(e.getValue()); Collections.sort(l); Log.i(MARKE, "ERGEBNIS " + e.getKey() + ": Mitte " + l.get(l.size() / 2) + " ms, längster " + l.get(l.size() - 1) + " ms, alle " + l); }
    }
}
