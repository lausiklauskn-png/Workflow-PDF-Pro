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

/**
 * Klappen, Drehen, Fenstergröße, Systemschrift, Anzeigegröße, Nachtmodus, fette Schrift und Sprache wechseln, WÄHREND die App läuft:
 * dieselbe Activity, dieselbe geladene Seite, nichts Getipptes verloren, Dokument, Seite, Zoom und Copilot bleiben.
 * Auf einem Klappgerät über die Klappzustände des Systems (cmd device_state), sonst über die Fenstergröße (wm size); das Protokoll
 * nennt den Weg. Emulator, kein echtes Gerät. Nur erfundene Daten.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeGeraeteTest {
    private final android.app.Instrumentation instr = InstrumentationRegistry.getInstrumentation();
    private final UiDevice geraet = UiDevice.getInstance(instr);
    private final List<String> maengel = new ArrayList<>();
    private MainActivity app;

    private interface Tun { void los() throws Exception; }
    private static final class Schritt { final String name; final Tun hin, zurueck; Schritt(String n, Tun h, Tun z) { name = n; hin = h; zurueck = z; } }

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
    /** Falz wie auf einem halb geklappten Gerät: Androids Fensterdienst meldet ihn jeder App (Jetpack WindowManager, WebView). */
    private void falzMelden(boolean an) throws Exception {
        if (!an) { sh("settings delete global display_features"); return; }
        Matcher m = Pattern.compile("Physical size: (\\d+)x(\\d+)").matcher(sh("wm size")); assertTrue(m.find()); int x = Integer.parseInt(m.group(1)) / 2;
        sh("settings put global display_features fold-[" + x + ",0," + x + "," + m.group(2) + "]-half-opened"); Thread.sleep(700);
    }
    /** Erst wenn unsere App vorn ist: im Hintergrund hört sie den Fensterdienst absichtlich nicht (Falz.java, onStop). Nach dem Aufklappen ist der Falz weg. */
    private void falzPruefen(String wann, boolean an) throws Exception {
        Log.i("WFP-Geraete", wann + " FALZ " + js("JSON.stringify({segmente:window.viewport?.segments?.length??null,css:matchMedia('(horizontal-viewport-segments: 2)').matches,viewport:'viewport' in window,haltung:navigator.devicePosture?.type??null,klasse:document.documentElement.dataset.wppFalz??null,webview:navigator.userAgent.match(/Chrome.[0-9.]+/)?.[0]})").replace("\\\"", ""));
        if (an && !bis("document.documentElement.dataset.wppFalz==='senkrecht'", 5)) {
            // Der Falz ist über eine Systemeinstellung gestellt (display_features). Gemessen (API 37 klapp, 23.12.2026): 3 von 87 Mal meldet Android sie
            // dieser App gar nicht, auch einem zweiten Zuhörer nicht. Nur dann einmal je Probe neu stellen. Hat Android gemeldet, ist es ein Mangel der App.
            String android = falzVonAndroid(); Log.i("WFP-Geraete", wann + " FALZ FEHLT, Android meldet " + android);
            if (!android.contains("FoldingFeature") && falzNeuGestellt++ == 0) { Log.i("WFP-Geraete", "FALZ NEU GESTELLT, Android hatte ihn nicht gemeldet"); sh("settings delete global display_features"); Thread.sleep(700); falzMelden(true); }
        }
        pruefe(wann + ": Falz " + (an ? "kommt nicht bei der Seite an" : "bleibt nach dem Aufklappen stehen"), bis(an ? "document.documentElement.dataset.wppFalz==='senkrecht'" : "!document.documentElement.dataset.wppFalz", 5));
        if (an && "true".equals(js("WPPCopilot.zustand.auf"))) pruefe("Copilot liegt auf dem Falz " + js("JSON.stringify(document.getElementById('cp').getBoundingClientRect())"), "true".equals(js("document.getElementById('cp').getBoundingClientRect().left>=WPPFenster.teile()[1].left")));
    }
    private int falzNeuGestellt;
    /** Was Androids Fensterdienst gerade meldet, an Falz.java vorbei. */
    private String falzVonAndroid() throws Exception {
        AtomicReference<String> info = new AtomicReference<>("nichts"); androidx.core.util.Consumer<androidx.window.layout.WindowLayoutInfo> h = i -> info.set(String.valueOf(i));
        androidx.window.java.layout.WindowInfoTrackerCallbackAdapter zwei = new androidx.window.java.layout.WindowInfoTrackerCallbackAdapter(androidx.window.layout.WindowInfoTracker.getOrCreate(app));
        instr.runOnMainSync(() -> zwei.addWindowLayoutInfoListener(app, Runnable::run, h)); Thread.sleep(1500); instr.runOnMainSync(() -> zwei.removeWindowLayoutInfoListener(h)); return info.get();
    }
    /** Alle Umbauten, jeder mit Hin- und Rückweg. */
    private List<Schritt> schritte() throws Exception {
        List<Schritt> l = new ArrayList<>(); String zustaende = sh("cmd device_state print-states");
        Matcher zu = Pattern.compile("identifier=(\\d+), name='CLOSED'").matcher(zustaende), halb = Pattern.compile("identifier=(\\d+), name='HALF_[A-Z]+'").matcher(zustaende);
        if (zu.find()) {
            Log.i("WFP-Geraete", "WEG Klappzustand des Systems"); String z = zu.group(1);
            // Der Emulator ohne Fenster schaltet beim Zuklappen nicht auf den Außenbildschirm um: Zustand UND halbe Breite zusammen setzen.
            l.add(new Schritt("zuklappen", () -> { sh("cmd device_state state " + z); sh("wm size " + haelfte()); geraet.wakeUp(); }, () -> { sh("cmd device_state state reset"); sh("wm size reset"); }));
            if (halb.find()) { String h = halb.group(1); l.add(new Schritt("halb geklappt", () -> { sh("cmd device_state state " + h); falzMelden(true); }, () -> { sh("cmd device_state state reset"); falzMelden(false); })); }
        } else Log.i("WFP-Geraete", "WEG Fenstergröße (kein Klappgerät)");
        l.add(new Schritt("Fenster schmal", () -> sh("wm size 1080x1848"), () -> sh("wm size reset")));
        l.add(new Schritt("Fenster fast quadratisch", () -> sh("wm size 1848x1800"), () -> sh("wm size reset")));
        l.add(new Schritt("gedreht", geraet::setOrientationLeft, geraet::setOrientationNatural));
        l.add(new Schritt("Systemschrift 1,3", () -> sh("settings put system font_scale 1.3"), () -> sh("settings put system font_scale 1.0")));
        l.add(new Schritt("Anzeigegröße", () -> sh("wm density 520"), () -> sh("wm density reset")));
        l.add(new Schritt("Nachtmodus", () -> sh("cmd uimode night yes"), () -> sh("cmd uimode night no")));
        if (Build.VERSION.SDK_INT >= 31) l.add(new Schritt("fette Schrift", () -> sh("settings put secure font_weight_adjustment 300"), () -> sh("settings put secure font_weight_adjustment 0")));
        String paket = app.getPackageName();
        if (Build.VERSION.SDK_INT >= 33) l.add(new Schritt("Sprache Arabisch", () -> sh("cmd locale set-app-locales " + paket + " --user 0 --locales ar"), () -> sh("cmd locale set-app-locales " + paket + " --user 0 --locales de-DE")));
        return l;
    }
    private void gleicheActivity(ActivityScenario<MainActivity> s, String wann) throws Exception {
        MainActivity vorher = app; s.onActivity(a -> app = a);
        pruefe(wann + ": Activity neu gestartet", vorher == app && !app.isDestroyed());
        if (vorher != app) bis("Boolean(window.__wfpdf&&window.WPPCopilot)", 60);
        pruefe(wann + ": Seite neu geladen", "\"geblieben\"".equals(js("window.__marke||''")));
    }
    private int zweiteTipps;
    /** Welches Fenster bekommt die Tipps? Ein Fehlerdialog einer fremden App lag am 23.12.2026 darüber und sah aus wie ein Fehler der App. */
    private String obenauf() throws Exception { Matcher m = Pattern.compile("mCurrentFocus=(.*)").matcher(sh("dumpsys window")); String s = "unbekannt"; while (m.find()) if (!m.group(1).trim().equals("null")) s = m.group(1).trim(); return s; }
    /** Antippen, bis die Bildschirmtastatur steht. Bekannte Grenze der App (22./23.12.2026, auch in 1.0.32; im nackten Fenster nie): kurz nach dem Start geht sie
     *  selten erst beim zweiten Antippen auf. Das steht dann im Protokoll; öfter als einmal je Probe oder auch beim zweiten Mal nicht ist ein Fehler. */
    private void antippen(String feld) throws Exception {
        tipp(feld); if (tastaturSichtbar(8)) return;
        Log.i("WFP-Geraete", "BEKANNTE GRENZE Tastatur geht erst beim zweiten Antippen auf " + zustand()); if (++zweiteTipps > 1) fail("Tastatur schon zum zweiten Mal in dieser Probe erst beim zweiten Antippen " + zustand());
        tipp(feld); if (!tastaturSichtbar(20)) fail("Feld zweimal angetippt, aber die Bildschirmtastatur geht nicht auf " + zustand() + " · obenauf: " + obenauf());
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
    private void reihe(ActivityScenario<MainActivity> s, String ort, String feld, String seiteUndZoom) throws Exception {
        String wert = ""; int n = 0, gebucht = letzteNummer(sh("dumpsys input_method"));   // Stand von Androids Buch, als zuletzt nachweislich ein Buchstabe der Bildschirmtastatur ankam
        for (Schritt schritt : schritte()) for (int weg = 0; weg < 2; weg++) {
            if ((verschlucken || selbstSchliessen) && n == 6) return;   // Gegenprobe: drei Umbauten genügen
            String name = ort + " · " + schritt.name + (weg == 0 ? "" : " zurück"); String buchstabe = String.valueOf((char) ('a' + n++ % 26));
            if (verschlucken && n == 3) js("(()=>{const e=" + feld + ";e.addEventListener('input',()=>{e.value=e.value.slice(0,-1)},{once:true})})();true");
            sh("input text " + buchstabe); wert += buchstabe;
            if (weg == 0) schritt.hin.los(); else schritt.zurueck.los();
            Thread.sleep(1600); if (selbstSchliessen && n == 4) tastatur(false);
            gleicheActivity(s, name); if (schritt.name.equals("halb geklappt")) falzPruefen(name, weg == 0);
            String danach = js("(" + feld + ")?.value");
            pruefe(name + ": Getipptes „" + wert + "“ ist " + danach, ("\"" + wert + "\"").equals(danach));
            pruefe(name + ": Cursor nicht mehr im Feld", "true".equals(js("document.activeElement===(" + feld + ")")));
            pruefe(name + ": Feld nicht im Bild", "true".equals(js("(()=>{const r=(" + feld + ").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.height>0})()")));
            pruefe(name + ": Seite/Zoom " + js("document.querySelector('[data-dok-seite]')?.value+'/'+__wfpdf.S.zoom"), ("\"" + seiteUndZoom + "\"").equals(js("document.querySelector('[data-dok-seite]')?.value+'/'+__wfpdf.S.zoom")));
            pruefe(name + ": Überstand " + js("document.documentElement.scrollWidth-innerWidth"), Integer.parseInt(js("Math.round(document.documentElement.scrollWidth-innerWidth)")) <= 1);
            // Nach dem Umbau weiterschreiben, diesmal über die Bildschirmtastatur: der Buchstabe gehört ans Ende.
            if (("\"" + wert + "\"").equals(danach)) {
                String weiter = String.valueOf((char) ('A' + (n - 1) % 26)); wert += weiter;
                String vergleich = "(" + feld + ")?.value==='" + wert + "'"; int davor = letzteNummer(sh("dumpsys input_method")); boolean da = rundruf(n, weiter, vergleich); String grund = da ? "" : tastaturGrund("RUNDRUF " + n + " " + weiter, weiter);
                String buch = da ? "" : sh("dumpsys input_method"); if (!da) Log.i("WFP-Geraete", "SEIT DEM LETZTEN BUCHSTABEN (nach #" + gebucht + ", vor dem Tippen #" + davor + "): " + seither(buch, gebucht));
                if (grund.startsWith("TASTATUR ZU") && androidHatGeschlossen(buch, gebucht)) {
                    // Bekannte Grenze (docs/ANDROID-GERAETE.md, Abschnitt 7): wie ein Mensch das Feld noch einmal antippen und weiterschreiben. Der ganze Text muss trotzdem da sein.
                    Log.i("WFP-Geraete", "BEKANNTE GRENZE Android hat die Tastatur nach dem Umbau geschlossen: " + name);
                    antippen(feld); davor = letzteNummer(sh("dumpsys input_method")); da = rundruf(n, weiter, vergleich); grund = da ? "" : "auch nach dem Antippen: " + tastaturGrund("RUNDRUF " + n + " " + weiter, weiter);
                }
                if (da) gebucht = davor; danach = js("(" + feld + ")?.value");
                pruefe(name + ": " + grund + ": weitergeschrieben „" + wert + "“ ist " + danach, da);
                pruefe(name + ": Schreibmarke steht bei " + js("(" + feld + ")?.selectionStart") + " statt am Ende", "true".equals(js("(" + feld + ")?.selectionStart===" + wert.length())));
            }
            Log.i("WFP-Geraete", name + " " + zustand()); bild(name.replaceAll("[^A-Za-z0-9]+", "-"));
            if (!("\"" + wert + "\"").equals(danach) || !"true".equals(js("document.activeElement===(" + feld + ")"))) { antippen(feld); js("(" + feld + ").value='" + wert + "';(" + feld + ").setSelectionRange(99,99);true"); gebucht = letzteNummer(sh("dumpsys input_method")); }
        }
    }
    private boolean verschlucken, selbstSchliessen;
    private boolean rundruf(int n, String t, String vergleich) throws Exception { Log.i("WFP-Geraete", "RUNDRUF " + n + " " + t); sh("am broadcast -a " + ProbeTastatur.TIPPEN + " --es t " + t); return bis(vergleich, 10); }
    private static final Pattern BUCH = Pattern.compile("SoftInputShowHideHistory #(\\d+):(.*?)(?=SoftInputShowHideHistory #|\\z)", Pattern.DOTALL), WARUM = Pattern.compile("\\breason=([A-Z_]+)");
    /** Nummer des neuesten Eintrags in Androids Buch über Öffnen und Schließen der Tastatur; -1, wenn es keines führt. */
    static int letzteNummer(String d) { int z = -1; Matcher m = BUCH.matcher(d); while (m.find()) z = Math.max(z, Integer.parseInt(m.group(1))); return z; }
    static String seither(String d, int ab) { StringBuilder b = new StringBuilder(); Matcher m = BUCH.matcher(d); while (m.find()) if (Integer.parseInt(m.group(1)) > ab) { Matcher w = WARUM.matcher(m.group(2)); b.append("#").append(m.group(1)).append(" ").append(w.find() ? w.group(1) : "ohne Grund").append(" "); } return b.length() == 0 ? "nichts" : b.toString().trim(); }
    /** Nur wenn Androids eigenes Buch es belegt: seit Eintrag „ab“ hat allein Android geschlossen (HIDE_UNSPECIFIED_WINDOW: das Fenster bekam den Fokus neu),
     *  und das war das Letzte. Hat auch die App geschlossen, fehlt ein Grund oder steht nichts Neues da, gilt es nicht. */
    static boolean androidHatGeschlossen(String d, int ab) {
        String zuletzt = ""; Matcher m = BUCH.matcher(d);
        while (m.find()) {
            if (Integer.parseInt(m.group(1)) <= ab) continue;
            Matcher w = WARUM.matcher(m.group(2)); if (!w.find()) return false; zuletzt = w.group(1);
            if (!zuletzt.startsWith("SHOW_") && !zuletzt.equals("HIDE_UNSPECIFIED_WINDOW")) return false;
        }
        return zuletzt.equals("HIDE_UNSPECIFIED_WINDOW");
    }
    /** Warum fehlt der Buchstabe der Bildschirmtastatur? Die Prüf-Tastatur schreibt mit, was sie getan hat. Jeder Grund bleibt ein Mangel. */
    private String tastaturGrund(String ab, String t) throws Exception {
        String p = sh("logcat -d -v raw -s WFP-Geraete:I"), g = grund(p.substring(Math.max(0, p.lastIndexOf(ab))), t);
        // Wer hat sie geschlossen? Android führt selbst Buch über Öffnen und Schließen, mit Grund (SoftInputShowHideReason).
        String d = sh("dumpsys input_method"); int i = d.indexOf("mSoftInputShowHideHistory"); if (g.startsWith("TASTATUR ZU")) Log.i("WFP-Geraete", "ANDROID ZUR TASTATUR " + (i < 0 ? "führt keine Liste" : letzte(d.substring(i), "SoftInputShowHideHistory #", 4)));
        return g;
    }
    /** Die letzten Einträge der Liste (älteste stehen vorn). */
    static String letzte(String d, String marke, int n) {
        int ab = d.lastIndexOf(marke), bis = Math.min(d.length(), ab + 700); if (ab < 0) return "leer"; for (int k = 1; k < n && d.lastIndexOf(marke, ab - 1) >= 0; k++) ab = d.lastIndexOf(marke, ab - 1);
        return d.substring(ab, Math.min(bis, ab + 3500)).replaceAll("\\s+", " ");
    }
    static String grund(String protokoll, String t) {
        for (String z : protokoll.split("\n")) if (z.startsWith("TASTATUR ")) {
            if (z.equals("TASTATUR nicht zu sehen, nichts getippt: " + t)) return "TASTATUR ZU, nichts getippt";
            if (z.equals("TASTATUR ohne ruhige Verbindung, nichts getippt: " + t)) return "VERBINDUNG WEG, nichts getippt";
            if (z.endsWith(t + " true")) return "BUCHSTABE VERLOREN, obwohl getippt"; if (z.endsWith(t + " false")) return "VERBINDUNG WEG, Eingabe abgelehnt";
        }
        return "Rundruf kam bei der Prüf-Tastatur nicht an";
    }
    @Test public void gruendeWerdenUnterschieden() {
        assertEquals("E #2: b E #3: c", letzte("Liste:\n E #1: a\n E #2: b\n E #3: c", "E #", 2)); assertEquals("leer", letzte("Liste:", "E #", 2));
        assertEquals("TASTATUR ZU, nichts getippt", grund("RUNDRUF 8 H\nTASTATUR Verbindung neu 435 ms nach der letzten Taste\nTASTATUR nicht zu sehen, nichts getippt: H", "H"));
        assertEquals("VERBINDUNG WEG, nichts getippt", grund("RUNDRUF 8 H\nTASTATUR ohne ruhige Verbindung, nichts getippt: H", "H"));
        assertEquals("BUCHSTABE VERLOREN, obwohl getippt", grund("RUNDRUF 8 H\nTASTATUR H true", "H")); assertEquals("VERBINDUNG WEG, Eingabe abgelehnt", grund("RUNDRUF 8 H\nTASTATUR H false", "H"));
        assertEquals("Rundruf kam bei der Prüf-Tastatur nicht an", grund("RUNDRUF 8 H\nTASTATUR Verbindung neu 435 ms nach der letzten Taste", "H"));
    }
    private static String buch(String... gruende) { StringBuilder b = new StringBuilder("  mSoftInputShowHideHistory:\n"); int i = 5; for (String g : gruende) b.append("   SoftInputShowHideHistory #").append(i++).append(":\n    time=2026-12-28 18:00:19.831 (timestamp=354312)\n   ").append(g.isEmpty() ? "" : " reason=" + g).append(" inFullscreenMode=false\n    requestClient=ClientState{a78326e uid=10147 pid=10130 displayId=0}\n"); return b.toString(); }
    /** Nur Androids eigenes Schließen gilt als bekannte Grenze, alles andere bleibt ein Mangel. */
    @Test public void nurAndroidsEigenesSchliessenIstDieBekannteGrenze() {
        String android = "HIDE_UNSPECIFIED_WINDOW", app = "HIDE_SOFT_INPUT", auf = "SHOW_SOFT_INPUT";
        assertEquals(6, letzteNummer(buch(auf, android))); assertEquals(-1, letzteNummer("Android führt kein Buch"));
        assertEquals("#6 HIDE_UNSPECIFIED_WINDOW #7 ohne Grund", seither(buch(auf, android, ""), 5)); assertEquals("nichts", seither(buch(auf), 5));
        assertTrue(androidHatGeschlossen(buch(auf, android), 5)); assertTrue(androidHatGeschlossen(buch(app, auf, android), 6));
        assertFalse("App schließt", androidHatGeschlossen(buch(auf, app), 5)); assertFalse("App und Android", androidHatGeschlossen(buch(auf, app, android), 5)); assertFalse("Android, dann App", androidHatGeschlossen(buch(auf, android, app), 5));
        assertFalse("alter Eintrag", androidHatGeschlossen(buch(auf, android), 6)); assertFalse("danach wieder geöffnet", androidHatGeschlossen(buch(auf, android, auf), 5));
        assertFalse("ohne Grund", androidHatGeschlossen(buch(auf, android, ""), 5)); assertFalse("anderer Grund", androidHatGeschlossen(buch(auf, "HIDE_ALWAYS_HIDDEN_STATE"), 5)); assertFalse("kein Buch", androidHatGeschlossen("", -1));
    }
    private void urteil() { assertTrue(maengel.size() + " Mängel:\n" + String.join("\n", maengel), maengel.isEmpty()); }

    @Test public void tippenImFormularUeberstehtJedenUmbau() throws Exception {
        pruefTastatur();   // vor dem Start der App, wie im Alltag
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s); js("document.querySelector('[data-dok-groesser]').click();true"); Thread.sleep(500);
            js("__wfpdf.dlg?0:0;document.querySelector('#seiten>.seite[data-i=\"1\"]').scrollIntoView();true"); Thread.sleep(600);
            String feld = "document.querySelector('#seiten input[title=\"Name1\"]')"; antippen(feld); Thread.sleep(600);
            String soll = "2/1.25"; Log.i("WFP-Geraete", "Start " + zustand());   // das Feld Name1 steht unten auf Seite 2 (oben wäre mit Tastatur noch Seite 1 im Bild), einmal vergrößert
            warte("document.querySelector('[data-dok-seite]').value+'/'+__wfpdf.S.zoom==='" + soll + "'", 5);
            reihe(s, "Formular", feld, soll); urteil();
        }
    }
    @Test public void tippenImCopilotUeberstehtJedenUmbau() throws Exception {
        pruefTastatur();
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s); js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(500);
            String soll = js("document.querySelector('[data-dok-seite]').value+'/'+__wfpdf.S.zoom").replace("\"", ""); String feld = "document.getElementById('cp-feld')"; antippen(feld);
            reihe(s, "Copilot", feld, soll);
            pruefe("Copilot: am Ende geschlossen", "true".equals(js("WPPCopilot.zustand.auf"))); urteil();
        }
    }
    /** Gegenprobe: verschluckt die Seite absichtlich einen einzigen Buchstaben, muss die Reihe es melden, und zwar nur dort. */
    @Test public void verschluckterBuchstabeFaelltAuf() throws Exception {
        pruefTastatur();
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s); js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(500);
            String soll = js("document.querySelector('[data-dok-seite]').value+'/'+__wfpdf.S.zoom").replace("\"", ""); String feld = "document.getElementById('cp-feld')"; antippen(feld);
            verschlucken = true; reihe(s, "Gegenprobe", feld, soll);
            assertEquals("Genau der verschluckte Buchstabe fällt auf: " + maengel, 1, maengel.size()); assertTrue(maengel.get(0), maengel.get(0).contains("Getipptes"));
        }
    }
    /** Gegenprobe: schließt die App die Tastatur nach einem Umbau selbst, bleibt das ein Mangel; die bekannte Grenze von Android deckt es nicht zu. */
    @Test public void schliesstDieAppSelbstFaelltEsAuf() throws Exception {
        pruefTastatur();
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s); js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(500);
            String soll = js("document.querySelector('[data-dok-seite]').value+'/'+__wfpdf.S.zoom").replace("\"", ""); String feld = "document.getElementById('cp-feld')"; antippen(feld);
            selbstSchliessen = true; reihe(s, "Selbst geschlossen", feld, soll); selbstSchliessen = false;
            assertFalse("Die App hat die Tastatur geschlossen, und niemand merkt es", maengel.isEmpty());
            assertTrue("Erster Mangel: " + maengel, maengel.get(0).contains("TASTATUR ZU, nichts getippt: weitergeschrieben"));
            String schritt = maengel.get(0).substring(0, maengel.get(0).indexOf(": ")); for (String m : maengel) assertTrue("Mangel an anderer Stelle: " + maengel, m.startsWith(schritt + ": "));
        }
    }
    @Test public void scannerUndFremdeAppImVordergrundUeberstehenUmbau() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s);
            js("window.__scan=0;(async()=>{__wfpdf.dlg.scanStarten('bibliothek');const c=document.createElement('canvas');c.width=600;c.height=800;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,600,800);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('ERFUNDEN',80,200);const b=await new Promise(r=>c.toBlob(r,'image/png'));await WFP.Scanner.hinzu([new File([b],'Foto.png',{type:'image/png'})]);window.__scan=1;})();true");
            warte("window.__scan===1", 90);
            for (Schritt schritt : schritte()) {
                // Wie bei der Kamera-App: eine andere App liegt vorn, während umgebaut wird; danach zurück.
                sh("am start -a android.settings.SETTINGS"); Thread.sleep(900); schritt.hin.los(); Thread.sleep(1200);
                android.app.ActivityManager m = (android.app.ActivityManager) app.getSystemService(android.content.Context.ACTIVITY_SERVICE); int t = app.getTaskId();
                m.getAppTasks().stream().filter(a -> a.getTaskInfo().taskId == t).findFirst().orElseThrow().moveToFront(); Thread.sleep(1500);
                gleicheActivity(s, "Scanner · " + schritt.name); boolean halb = schritt.name.equals("halb geklappt"); if (halb) falzPruefen("Scanner · " + schritt.name, true);
                pruefe("Scanner · " + schritt.name + ": aufgenommene Seite weg", "1".equals(js("WFP.Scanner.zustand()?.seiten?.length")));
                bild("Scanner-" + schritt.name.replaceAll("[^A-Za-z0-9]+", "-")); schritt.zurueck.los(); Thread.sleep(1000); gleicheActivity(s, "Scanner · " + schritt.name + " zurück"); if (halb) falzPruefen("Scanner · " + schritt.name + " zurück", false);
            }
            urteil();
        }
    }
    /** Nach dem Schließen der Tastatur und nach jedem Umbau füllt die Web-Ansicht das Fenster wieder ganz (dunkle Linie, Klaus am DeX-Monitor). */
    private void tastaturReihe(String ort) throws Exception {
        int[] vorher = rahmen(); Log.i("WFP-Geraete", ort + " · Tastatur zu " + zustand());
        pruefe(ort + ": dunkle Linie schon vorher " + dunkleLinie(), dunkleLinie().isEmpty());
        for (int i = 0; i < 4; i++) {
            antippen("document.getElementById('cp-feld')"); Thread.sleep(900); String offen = zustand(); int[] auf = rahmen(); if (i == 0) { Log.i("WFP-Geraete", ort + " · Tastatur offen " + offen); bild(ort + "-Tastatur-offen"); }
            pruefe(ort + " " + i + ": Eingabezeile verdeckt", "true".equals(js("document.getElementById('cp-feld').getBoundingClientRect().bottom<=innerHeight+1")));
            js("document.activeElement.blur();true");
            instr.runOnMainSync(() -> ((android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(app.getBridge().getWebView().getWindowToken(), 0));
            Thread.sleep(1300); int[] zu = rahmen(); String linie = dunkleLinie();
            pruefe(ort + " " + i + ": Rest im Fensterrahmen " + zustand(), java.util.Arrays.equals(zu, vorher));
            pruefe(ort + " " + i + ": Fenster verschoben statt verkleinert", auf[3] == vorher[3]);
            pruefe(ort + " " + i + ": dunkle Linie im Bild " + linie, linie.isEmpty());
            if ("Vollbild".equals(ort)) pruefe(ort + " " + i + ": Web-Ansicht wird nicht kleiner, Eingabe läge darunter (" + offen + ")", auf[1] < vorher[1] - 100);
        }
        // Schnelle Wechsel wie im Copilot (Feld verschwindet, während die Tastatur noch aufgeht; Hinweis WPP-B4): Tastatur auf und zu, ohne zu warten.
        for (int pause : new int[]{0, 40, 90, 160, 260, 400}) {
            tastatur(true); Thread.sleep(pause); tastatur(false); Thread.sleep(pause); tastatur(true); Thread.sleep(pause); js("document.activeElement.blur();true"); tastatur(false);
            Thread.sleep(1500); String linie = dunkleLinie();
            pruefe(ort + " schnell " + pause + " ms: Rest im Fensterrahmen " + zustand(), java.util.Arrays.equals(rahmen(), vorher));
            pruefe(ort + " schnell " + pause + " ms: dunkle Linie im Bild " + linie, linie.isEmpty());
        }
        bild(ort + "-Tastatur-zu");
    }
    private void tastatur(boolean auf) throws Exception {
        if (auf) js("document.getElementById('cp-feld').focus();true");
        instr.runOnMainSync(() -> { WebView w = app.getBridge().getWebView(); android.view.inputmethod.InputMethodManager m = (android.view.inputmethod.InputMethodManager) app.getSystemService(android.content.Context.INPUT_METHOD_SERVICE);
            if (auf) { w.requestFocus(); m.showSoftInput(w, 0); } else m.hideSoftInputFromWindow(w.getWindowToken(), 0); });
    }
    /** Bildschirmfoto: schmale dunkle Zeilen fast über die ganze Fensterbreite, mit hellen Zeilen darüber und darunter. Leer = keine. */
    private String dunkleLinie() throws Exception {
        AtomicReference<android.graphics.Rect> r = new AtomicReference<>(); instr.runOnMainSync(() -> { WebView w = app.getBridge().getWebView(); int[] o = new int[2]; w.getLocationOnScreen(o); r.set(new android.graphics.Rect(o[0], o[1], o[0] + w.getWidth(), o[1] + w.getHeight())); });
        android.graphics.Bitmap b = instr.getUiAutomation().takeScreenshot().copy(android.graphics.Bitmap.Config.ARGB_8888, false); return linien(b, r.get());
    }
    static String linien(android.graphics.Bitmap b, android.graphics.Rect f) {
        int l = Math.max(0, f.left), t = Math.max(0, f.top), re = Math.min(b.getWidth(), f.right), u = Math.min(b.getHeight(), f.bottom), n = 0; int[] zeile = new int[b.getWidth()]; float[] dunkel = new float[Math.max(0, u - t)];
        for (int y = t; y < u; y++) { b.getPixels(zeile, 0, b.getWidth(), 0, y, b.getWidth(), 1); n = 0; for (int x = l; x < re; x++) { int p = zeile[x], ro = (p >> 16) & 255, g = (p >> 8) & 255, bl = p & 255; if ((ro * 3 + g * 6 + bl) / 10 < 110 && Math.max(ro, Math.max(g, bl)) - Math.min(ro, Math.min(g, bl)) < 50) n++; /* grau/schwarz, nicht die rote Kopflinie */ } dunkel[y - t] = n / (float) (re - l); }
        StringBuilder s = new StringBuilder();
        for (int i = 12; i < dunkel.length - 12; i++) if (dunkel[i] > .85f && dunkel[i - 1] <= .85f) { int e = i; while (e < dunkel.length && dunkel[e] > .85f) e++; if (e - i <= 10 && e + 6 < dunkel.length && dunkel[i - 8] < .5f && dunkel[e + 6] < .5f) s.append("bei ").append(100 * i / dunkel.length).append(" % (").append(e - i).append(" px) "); }
        return s.toString();
    }
    @Test public void liniensucheFindetEineGestellteLinie() {
        android.graphics.Bitmap b = android.graphics.Bitmap.createBitmap(400, 600, android.graphics.Bitmap.Config.ARGB_8888); b.eraseColor(0xfff4f5f8); android.graphics.Rect f = new android.graphics.Rect(0, 0, 400, 600);
        assertEquals("", linien(b, f)); android.graphics.Paint p = new android.graphics.Paint(); p.setColor(0xff222222); new android.graphics.Canvas(b).drawRect(12, 342, 388, 345, p); assertTrue(linien(b, f).startsWith("bei 57 %"));
    }
    @Test public void tastaturLaesstKeinenRestImFensterrahmen() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            starte(s); js("WPPCopilot.auf({});true"); warte("WPPCopilot.zustand.auf&&WPPCopilot.zustand.geladen", 30); Thread.sleep(500);
            tastaturReihe("Vollbild");
            // Freies Fenster wie im DeX-/Desktop-Modus, soweit das Abbild es hergibt; sonst steht im Protokoll, dass es nicht ging.
            sh("settings put global enable_freeform_support 1"); sh("settings put global force_resizable_activities 1"); int t = app.getTaskId();
            sh("am start -n " + app.getPackageName() + "/" + MainActivity.class.getName() + " --windowingMode 5"); Thread.sleep(1500);
            sh("am task resize " + t + " 200 150 1500 1250"); Thread.sleep(1500); gleicheActivity(s, "freies Fenster");
            int[] r = rahmen(); boolean frei = app.isInMultiWindowMode(); Log.i("WFP-Geraete", "FREIES FENSTER " + (frei ? "ja " : "NICHT VERFUEGBAR ") + zustand());
            if (frei) { tastaturReihe("Fenster"); sh("am task resize " + t + " 200 150 1100 1000"); Thread.sleep(1500); tastaturReihe("Fenster klein"); gleicheActivity(s, "freies Fenster klein"); }
            urteil();
        }
    }
    private static int ort(View v) { int[] o = new int[2]; v.getLocationInWindow(o); return o[1]; }
    private int[] rahmen() { int[] r = new int[4]; instr.runOnMainSync(() -> { WebView w = app.getBridge().getWebView(); r[0] = w.getWidth(); r[1] = w.getHeight(); r[2] = app.getWindow().getDecorView().getPaddingBottom(); r[3] = ort(w); }); return r; }
}
