package de.familyprojekt.workflowpdf.pro;

import android.content.*;
import android.content.pm.ResolveInfo;
import android.os.*;
import android.provider.Settings;
import android.speech.*;
import android.util.Log;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.test.uiautomator.UiDevice;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.*;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/** MESSUNG, nicht übernehmen. */
@RunWith(AndroidJUnit4.class)
@FixMethodOrder(org.junit.runners.MethodSorters.NAME_ASCENDING)
public final class NativeSprachMessung {
    private final android.app.Instrumentation in = InstrumentationRegistry.getInstrumentation(); private final Context c = in.getTargetContext(); private String vorher;
    private static void log(String s) { for (int p = 0; p < s.length(); p += 3000) Log.i("WPP-Mess", s.substring(p, Math.min(s.length(), p + 3000)).replace('\n', ' ')); }
    private String sh(String b) throws Exception { return UiDevice.getInstance(in).executeShellCommand(b).trim(); }
    private void dienst(String k) { android.app.UiAutomation a = in.getUiAutomation(); a.adoptShellPermissionIdentity("android.permission.WRITE_SECURE_SETTINGS"); try { Settings.Secure.putString(c.getContentResolver(), "voice_recognition_service", k); } finally { a.dropShellPermissionIdentity(); } }
    private String attrappe() { return new ComponentName(c, FixtureSpeechService.class).flattenToString(); }
    @Before public void vor() throws Exception { vorher = Settings.Secure.getString(c.getContentResolver(), "voice_recognition_service"); sh("pm grant " + c.getPackageName() + " android.permission.RECORD_AUDIO"); }
    @After public void nach() { dienst(vorher); }

    @Test public void a_stand() throws Exception {
        log("STAND api=" + Build.VERSION.SDK_INT + " isRecognitionAvailable=" + SpeechRecognizer.isRecognitionAvailable(c) + " geraet=" + (Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c)) + " eingestellt=" + vorher);
        for (String n : new String[]{"config_defaultOnDeviceSpeechRecognitionService", "config_systemSpeechRecognizer", "config_defaultOnDeviceIntelligenceService"}) { int id = c.getResources().getIdentifier(n, "string", "android"); log("CONFIG " + n + "=" + (id == 0 ? "gibt es nicht" : "[" + c.getResources().getString(id) + "]")); }
        for (ResolveInfo r : c.getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0)) { String v = "?"; try { v = c.getPackageManager().getPackageInfo(r.serviceInfo.packageName, 0).versionName; } catch (Exception e) { v = "" + e; } log("DIENST " + r.serviceInfo.packageName + "/" + r.serviceInfo.name + " " + v + " an=" + r.serviceInfo.enabled); }
        log("DUMPSYS " + sh("dumpsys speech_recognition"));
    }
    private void direkt(String name, boolean geraet, String lang) throws Exception {
        long t0 = SystemClock.elapsedRealtime(); CountDownLatch ende = new CountDownLatch(1); AtomicReference<SpeechRecognizer> r = new AtomicReference<>(); List<String> l = Collections.synchronizedList(new ArrayList<>());
        java.util.function.Consumer<String> n = s -> l.add((SystemClock.elapsedRealtime() - t0) + "ms " + s);
        in.runOnMainSync(() -> { try {
            SpeechRecognizer s = geraet ? SpeechRecognizer.createOnDeviceSpeechRecognizer(c) : SpeechRecognizer.createSpeechRecognizer(c); r.set(s);
            s.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { n.accept("ready"); } @Override public void onBeginningOfSpeech() { n.accept("begin"); } @Override public void onRmsChanged(float f) { if (l.isEmpty() || !l.get(l.size() - 1).endsWith("rms")) n.accept("rms"); } @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { n.accept("endOfSpeech"); } @Override public void onError(int e) { n.accept("FEHLER " + e); ende.countDown(); } @Override public void onResults(Bundle b) { n.accept("results " + b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)); ende.countDown(); }
                @Override public void onPartialResults(Bundle b) { n.accept("partial " + b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)); } @Override public void onEvent(int t, Bundle b) { n.accept("event " + t); } });
            s.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, geraet)); n.accept("startListening ok");
        } catch (Throwable x) { n.accept("AUSNAHME " + x); ende.countDown(); } });
        if (!ende.await(20, TimeUnit.SECONDS)) { n.accept("stopListening"); in.runOnMainSync(() -> r.get().stopListening()); if (!ende.await(10, TimeUnit.SECONDS)) n.accept("auch danach nichts"); }
        in.runOnMainSync(() -> { if (r.get() != null) r.get().destroy(); }); log("DIREKT " + name + " " + lang + ": " + l); Thread.sleep(1000);
    }
    @Test public void b_direkt() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { Thread.sleep(4000);
            if (Build.VERSION.SDK_INT >= 31) { direkt("Gerät", true, "de-DE"); direkt("Gerät", true, "en-US"); } direkt("Standard", false, "de-DE");
            dienst(attrappe()); if (Build.VERSION.SDK_INT >= 31) direkt("Gerät, Attrappe eingestellt", true, "de-DE"); direkt("Standard, Attrappe eingestellt", false, "de-DE");
        }
    }
    private MainActivity app;
    private String js(String code) throws Exception { CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>(); in.runOnMainSync(() -> app.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); })); assertTrue(f.await(30, TimeUnit.SECONDS)); return w.get(); }
    private void warte(String code) throws Exception { long e = System.nanoTime() + 60_000_000_000L; while (!"true".equals(js(code))) { if (System.nanoTime() > e) fail(code); Thread.sleep(100); } }
    private void inDerApp(String wahl, boolean mitAttrappe) throws Exception {
        dienst(mitAttrappe ? attrappe() : vorher);
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) { s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition&&window.WPPSprache)");
            js(wahl == null ? "localStorage.removeItem('wpp_spracherkennung_v1');true" : "localStorage.setItem('wpp_spracherkennung_v1',JSON.stringify({weg:'" + wahl + "'}));true"); in.runOnMainSync(() -> app.recreate()); Thread.sleep(3000); s.onActivity(a -> app = a); warte("Boolean(window.__wfpdf&&window.WFSprechen&&window.SpeechRecognition&&window.WPPSprache)"); Thread.sleep(2500);
            js("window.__m=[];window.__t0=performance.now();const z=(...a)=>__m.push(Math.round(performance.now()-__t0)+'ms '+a.join(' '));Capacitor.Plugins.WorkflowSpeech.addListener('speech',e=>z('plugin',e.kind,e.text||'',e.error||''));addEventListener('wpp-sprachpaket-fehlt',()=>z('PAKET FEHLT'));"
                + "const box=document.createElement('div'),field=document.createElement('textarea'),button=document.createElement('button');box.append(field,button);document.body.append(box);window.__v=WFSprechen.anhaengen({knopf:button,nach:box,feld:field,sprache:()=>'de-DE',text:(t,f)=>z('TEXT',t,f),meldung:e=>z('MELDUNG',e)});button.click();window.__war=__v.laeuft();const u=setInterval(()=>{if(!__v.laeuft()){z('Diktat zu Ende');clearInterval(u)}},50);true");
            Thread.sleep(300); String art = js("JSON.stringify(WPPSprache.letzte())"); for (int i = 0; i < 300 && !js("__m.some(x=>x.endsWith('Diktat zu Ende'))").equals("true"); i++) Thread.sleep(100); Thread.sleep(1500);
            log("APP gespeichert=" + wahl + " Attrappe=" + mitAttrappe + " genommen=" + art + ": " + js("__m.join(' | ')") + " läuft noch=" + js("__v.laeuft()") + " merk=" + js("localStorage.getItem('wpp_spracherkennung_v1')"));
        }
    }
    @Test public void c_app() throws Exception { for (boolean at : new boolean[]{true, false}) for (String w : new String[]{null, "google", "android"}) try { inDerApp(w, at); } catch (Throwable x) { log("APP gespeichert=" + w + " Attrappe=" + at + " ABGEBROCHEN " + x); } }
}
