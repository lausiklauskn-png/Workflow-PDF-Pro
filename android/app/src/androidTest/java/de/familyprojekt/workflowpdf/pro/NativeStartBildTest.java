package de.familyprojekt.workflowpdf.pro;

import android.util.Log;
import android.webkit.WebView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import androidx.webkit.WebViewCompat;
import java.util.Collections;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Assume;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Seitenaufbau Bild für Bild, gezählt in der Seite selbst (ein Zähler vor dem ersten Skript): in wie vielen gemalten Bildern ist der alte Kopf des
 * Kerns sichtbar, bevor der neue steht? Bildschirmfotos treffen den Augenblick zu selten.
 */
@RunWith(AndroidJUnit4.class)
public final class NativeStartBildTest {
    private static final String ZAEHLER = "if(window===top){window.__b={alt:0,leer:0,bis:0,altMs:0,neu:0};let v=performance.now();const f=()=>{const t=performance.now(),k=document.querySelector('header.kopf'),s=!!k&&k.checkVisibility({visibilityProperty:true,opacityProperty:true})&&k.getBoundingClientRect().height>4,n=!!document.querySelector('#wppLeiste .wpp-k');"
        + "if(n&&s){__b.neu=Math.round(t);return;}if(s){__b.alt++;__b.altMs+=Math.round(t-v);}else __b.leer++;v=t;requestAnimationFrame(f);};requestAnimationFrame(f);}";
    private String js(MainActivity a, String code) throws Exception { CountDownLatch f = new CountDownLatch(1); AtomicReference<String> w = new AtomicReference<>(); InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> a.getBridge().getWebView().evaluateJavascript(code, r -> { w.set(r); f.countDown(); })); assertTrue(f.await(20, TimeUnit.SECONDS)); return w.get(); }
    @Test public void nieDerAlteKopf() throws Exception {
        String stand = InstrumentationRegistry.getArguments().getString("stand"); Assume.assumeTrue("nur im Messlauf", stand != null); int alt = 0; StringBuilder folge = new StringBuilder();
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            MainActivity[] a = new MainActivity[1]; s.onActivity(x -> a[0] = x);
            s.onActivity(x -> WebViewCompat.addDocumentStartJavaScript(x.getBridge().getWebView(), ZAEHLER, Collections.singleton("https://localhost")));
            Thread.sleep(6000);
            for (int runde = 1; runde <= 6; runde++) {
                if (runde % 2 == 0) js(a[0], "caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x)))).then(()=>navigator.serviceWorker.getRegistrations()).then(r=>Promise.all(r.map(x=>x.unregister())));true");   // wie beim allerersten Öffnen
                Thread.sleep(1200); final boolean frisch = runde % 2 == 0;
                InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> { WebView w = a[0].getBridge().getWebView(); if (frisch) w.clearCache(true); w.reload(); });
                String z = "null"; long ende = System.nanoTime() + TimeUnit.SECONDS.toNanos(40); Thread.sleep(700);
                while (System.nanoTime() < ende) { z = js(a[0], "window.__b&&__b.neu?JSON.stringify(__b):null"); if (!"null".equals(z)) break; Thread.sleep(200); }
                assertNotEquals("neuer Kopf kam nie", "null", z); JSONObject b = new JSONObject(new JSONArray("[" + z + "]").getString(0)); alt += b.getInt("alt");
                folge.append(" | ").append(frisch ? "ohne Vorrat" : "mit Vorrat").append(": alter Kopf in ").append(b.getInt("alt")).append(" Bildern (").append(b.getInt("altMs")).append(" ms), leer ").append(b.getInt("leer")).append(", neuer Kopf nach ").append(b.getInt("neu")).append(" ms");
            }
        }
        Log.i("WFP-Geraete", "STARTBILD " + stand + " API" + android.os.Build.VERSION.SDK_INT + folge); assertEquals("alter Kopf zu sehen:" + folge, 0, alt);
    }
}
