package de.familyprojekt.workflowpdf.pro;

import android.util.Log;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.util.TreeMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Messung auf Zuruf: eine Taste der angeschlossenen Tastatur („input text“), im selben Augenblick dreht sich der Bildschirm oder das Fenster wird
 * schmal/quadratisch. Gezählt wird, wie oft der Buchstabe danach fehlt oder an der falschen Stelle steht. Bekannte Grenze der App (ProbeTastatur.java):
 * die Messung meldet die Quote und wird davon nicht rot, wohl aber, wenn sie nichts messen konnte.
 * -e ort formular|copilot · -e min Minuten · -e nach Millisekunden (0 = Taste direkt vor dem Umbau, sonst so lange danach)
 */
@RunWith(AndroidJUnit4.class)
@Messlauf
public final class NativeTasteBeimDrehenTest {
    private static final String MARKE = "WPP-Drehen";
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation();
    private final UiDevice g = UiDevice.getInstance(in);
    private MainActivity app;

    private interface Tun { void los() throws Exception; }
    private static String angabe(String name, String sonst) { return InstrumentationRegistry.getArguments().getString(name, sonst); }
    private String sh(String b) throws Exception { return g.executeShellCommand(b).trim(); }
    private String js(String code) throws Exception {
        CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>();
        in.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); }));
        assertTrue("WebView antwortet nicht", f.await(60, TimeUnit.SECONDS)); return w.get();
    }
    private void warte(String code, int s) throws Exception {
        long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(s);
        while (!"true".equals(js(code))) { if (System.nanoTime() > ende) fail("Zeit abgelaufen: " + code); Thread.sleep(150); }
    }
    private String wert(String feld) throws Exception { String z = js("(" + feld + ")?.value"); return z.length() > 1 ? z.substring(1, z.length() - 1) : z; }
    private void leeren(String feld) throws Exception {
        js("document.activeElement.blur();true"); Thread.sleep(700);
        js("(()=>{const e=" + feld + ";e.value='';e.dispatchEvent(new Event('input',{bubbles:true}));e.scrollIntoView({block:'center'})})();true"); Thread.sleep(600);
        String[] p = js("(()=>{const r=(" + feld + ").getBoundingClientRect();return (r.left+r.width/2)*devicePixelRatio+','+(r.top+r.height/2)*devicePixelRatio})()").replace("\"", "").split(",");
        int[] o = new int[2]; in.runOnMainSync(() -> app.getBridge().getWebView().getLocationOnScreen(o));
        sh("input tap " + (o[0] + Math.round(Float.parseFloat(p[0]))) + " " + (o[1] + Math.round(Float.parseFloat(p[1])))); Thread.sleep(1200);
    }
    private void zurueck() throws Exception { sh("wm size reset"); g.setOrientationNatural(); Thread.sleep(900); }

    @Test public void tasteBeimUmbau() throws Exception {
        String ort = angabe("ort", "formular"); int minuten = Integer.parseInt(angabe("min", "10")), nach = Integer.parseInt(angabe("nach", "0"));
        assertTrue("ort ist formular oder copilot: " + ort, ort.equals("formular") || ort.equals("copilot"));
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.PDFLib&&window.WPPDokument&&window.WFPNativeFiles)", 90);
            js("localStorage.setItem('wpp_ocr_v1','aus');window.__fertig=0;(async()=>{const {PDFDocument}=PDFLib,pdf=await PDFDocument.create();for(let i=0;i<3;i++){const p=pdf.addPage([595,842]);pdf.getForm().createTextField('Name'+i).addToPage(p,{x:60,y:300,width:240,height:28});}"
                + "await __wfpdf.importDateien([new File([await pdf.save()],'Tippprobe.pdf',{type:'application/pdf'})],null,{});window.__fertig=1;})();true");
            warte("window.__fertig===1&&document.querySelectorAll('#seiten>.seite').length===3", 60); Thread.sleep(1500);
            String feld;
            if (ort.equals("copilot")) { js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); feld = "document.getElementById('cp-feld')"; }
            else {
                js("document.querySelector('[data-dok-groesser]').click();true"); Thread.sleep(500);
                js("document.querySelector('#seiten>.seite[data-i=\"1\"]').scrollIntoView();document.querySelector('#seiten input')||document.getElementById('mAusfuellen').click();true"); Thread.sleep(900);
                feld = "document.querySelector('#seiten input[title=\"Name1\"]')";
            }
            messen(ort, feld, minuten, nach);
        } finally { sh("wm size reset"); g.setOrientationNatural(); g.unfreezeRotation(); }
    }

    private void messen(String ort, String feld, int minuten, int nach) throws Exception {
        String[] name = { "schmal", "schmal zurück", "quadratisch", "quadratisch zurück", "gedreht", "gedreht zurück" };
        Tun[] tun = { () -> sh("wm size 1080x1848"), () -> sh("wm size reset"), () -> sh("wm size 1848x1800"), () -> sh("wm size reset"), g::setOrientationLeft, g::setOrientationNatural };
        TreeMap<String, int[]> jeArt = new TreeMap<>(); int tasten = 0, verloren = 0, verschoben = 0, ungueltig = 0; long ende = System.nanoTime() + TimeUnit.MINUTES.toNanos(minuten);
        while (System.nanoTime() < ende) {
            leeren(feld); if (!wert(feld).isEmpty()) { ungueltig++; continue; }
            String soll = "";
            for (int i = 0; i < 12 && System.nanoTime() < ende; i++) {
                int art = i < 6 ? i : 4 + i % 2; String b = String.valueOf((char) ('a' + i)); soll += b;
                if (nach == 0) sh("input text " + b);
                tun[art].los();
                if (nach > 0) { Thread.sleep(nach); sh("input text " + b); }
                Thread.sleep(1600); String da = wert(feld); int[] k = jeArt.computeIfAbsent(name[art], x -> new int[2]); tasten++; k[1]++;
                if (da.equals(soll)) continue;
                Thread.sleep(6000); String spaeter = wert(feld); if (spaeter.equals(soll)) continue;   // nur verspätet, nicht verloren
                if (spaeter.length() == soll.length()) verschoben++; else verloren++;
                k[0]++; Log.i(MARKE, "FEHLT " + ort + " · " + name[art] + ": soll " + soll + " ist " + spaeter); break;   // danach ist das Wort falsch, neu beginnen
            }
            zurueck();
        }
        StringBuilder t = new StringBuilder(); jeArt.forEach((n, k) -> t.append(" · ").append(n).append(" ").append(k[0]).append("/").append(k[1]));
        Log.i(MARKE, String.format(java.util.Locale.GERMANY, "ERGEBNIS %s, Taste %s: %d von %d Tasten falsch (%.1f %%), davon %d verloren, %d verschoben%s · Feld nicht leer zu bekommen: %d",
            ort, nach == 0 ? "beim Umbau" : nach + " ms nach dem Umbau", verloren + verschoben, tasten, tasten == 0 ? 0 : 100.0 * (verloren + verschoben) / tasten, verloren, verschoben, t, ungueltig));
        assertTrue("nichts gemessen (" + tasten + " Tasten)", tasten >= 10);
    }
}
