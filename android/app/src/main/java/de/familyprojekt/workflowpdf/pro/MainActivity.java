package de.familyprojekt.workflowpdf.pro;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;

public class MainActivity extends BridgeActivity {
    private boolean runtimeNotice;
    private static final String RECEIPT_STATE="workflow.incoming.intent";
    private android.content.Intent incomingReceipt;
    private boolean restoreIncoming;
    private Falz falz;
    private de.familyprojekt.fenster.TastaturHilfe tastaturHilfe;
    @Override public boolean dispatchTouchEvent(android.view.MotionEvent e){if(tastaturHilfe!=null)tastaturHilfe.beruehrt(e);return super.dispatchTouchEvent(e);}
    /** Das zuletzt gebaute Fenster: kommt onDestroy eines alten erst danach an, gehören die laufenden Aufgaben schon der neuen Seite. */
    private static MainActivity aktuell;
    @Override public void onCreate(Bundle state) {
        aktuell=this;
        // Keep sanitized receipt state independent of Android's launch intent;
        // changing the latter disrupts Activity lifecycle/launch observers.
        if(state!=null&&state.containsKey(RECEIPT_STATE)){
            incomingReceipt=state.getParcelable(RECEIPT_STATE);
            restoreIncoming=incomingReceipt!=null;
        }
        registerPlugin(ProFilesPlugin.class);
        registerPlugin(ProImportPlugin.class);
        registerPlugin(ProIncomingPlugin.class);
        registerPlugin(ProVaultPlugin.class);
        registerPlugin(ProChromePlugin.class);
        registerPlugin(ProSpeechPlugin.class);
        registerPlugin(ProVorlesenPlugin.class);
        registerPlugin(ProTranslatePlugin.class);
        registerPlugin(ProUpdatesPlugin.class);
        registerPlugin(de.familyprojekt.dateiorganizer.DoUpdatesPlugin.class);   // family-projekt.de (Klaus 01.12.2026)
        registerPlugin(ProScanDirektPlugin.class);
        registerPlugin(de.familyprojekt.hintergrund.ProHintergrundPlugin.class);
        registerPlugin(ModellAblagePlugin.class);
        super.onCreate(state);
        de.familyprojekt.fenster.FensterRaender.anInhalt(this);   // Leisten, Handy-Tasten, Fensterleiste, Tastatur; Capacitors eigener Weg ist aus (insetsHandling)
        de.familyprojekt.fenster.TastenStreifen.anwenden(this);   // Android 15, dunkles System: Tasten sonst kaum zu sehen
        if(bridge==null){if(!runtimeNotice)showRuntimeNotice();return;}
        // Leitfaden § 1.8 (Klaus 2026-10-29, wie BookLedgerPro): die WebView übernimmt sonst Androids Systemschrift (textZoom) und startet
        // größer als die PWA. Die App startet bei 100 %; größer macht man sie mit „A··A“ im Kopf (nur die Schrift wächst).
        bridge.getWebView().getSettings().setTextZoom(100);
        // Gemeinsame Ablage der Sprachmodelle (Nachtsitzung 01.12.2026): das Plugin „ModellAblage“ setzt in load() einen Abfänger für
        // https://localhost/_modellablage/… (und COOP/COEP für die Hauptseite). Dieser Client ersetzt ihn nicht, sondern reicht das
        // Laden an ihn weiter; die Link-Regel unten bleibt. Der Service Worker des Kerns holt dieselben Adressen über den
        // ServiceWorkerClient – dort hängt derselbe Weg, sonst lieferte der lokale Server Capacitors die Seite statt der Modelldatei.
        final BridgeWebViewClient ablage = bridge.getWebViewClient();
        android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(new android.webkit.ServiceWorkerClient() {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebResourceRequest request) {
                android.net.Uri u = request.getUrl(); String p = u.getPath();
                if (ablage != null && "localhost".equals(u.getHost()) && p != null && p.startsWith(ModellAblagePlugin.PFAD)) return ablage.shouldInterceptRequest(bridge.getWebView(), request);
                return isoliert(request, bridge.getLocalServer().shouldInterceptRequest(request));
            }
        });
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override public android.webkit.WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return isoliert(request, ablage != null ? ablage.shouldInterceptRequest(view, request) : super.shouldInterceptRequest(view, request));
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                android.net.Uri uri = request.getUrl();
                if ("https".equals(uri.getScheme()) && "localhost".equals(uri.getHost()) && uri.getPort() == -1)
                    return super.shouldOverrideUrlLoading(view, request);
                if (VideoRahmen.erlaubt(uri.getScheme(), uri.getHost(), uri.getPort(), uri.getPath(), request.isForMainFrame())) return false;   // Video-Handbuch im kleinen Fenster
                // A remote page must never replace the app or inherit its native bridge.
                if (request.isForMainFrame() && request.hasGesture() && java.util.Arrays.asList("http", "https", "mailto", "tel").contains(uri.getScheme())) {
                    try { startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, uri).addCategory(android.content.Intent.CATEGORY_BROWSABLE)); }
                    catch (Exception error) { android.widget.Toast.makeText(MainActivity.this, "Browser / App unavailable", android.widget.Toast.LENGTH_SHORT).show(); }
                }
                return true;
            }
        });
        falz=new Falz(this,bridge.getWebView());
        tastaturHilfe=new de.familyprojekt.fenster.TastaturHilfe(this,bridge.getWebView());   // Tastatur geht nach dem Antippen selten nicht auf
        bridge.addWebViewListener(new com.getcapacitor.WebViewListener(){@Override public void onPageLoaded(WebView view){falz.melden();}});
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (bridge == null) { moveTaskToBack(true); return; }
                bridge.getWebView().evaluateJavascript("window.WFPNativeNavigation?.back() === true", handled -> {
                    if ("true".equals(handled)) return;
                    if (bridge.getWebView().canGoBack()) bridge.getWebView().goBack();
                    else moveTaskToBack(true);
                });
            }
        });
    }
    /** Jede eigene Antwort (Seiten, auch im Rahmen wie native/pro-verbund.html, Skripte, Worker, Modelle) trägt COOP/COEP wie die
     *  Hauptseite, sonst blockiert die WebView Rahmen und Worker (ERR_BLOCKED_BY_RESPONSE). Siehe {@link Isolation}. */
    private static android.webkit.WebResourceResponse isoliert(WebResourceRequest request, android.webkit.WebResourceResponse w) {
        if (w == null) return null;
        android.net.Uri u = request.getUrl();
        if (Isolation.eigeneAntwort(u.getHost())) w.setResponseHeaders(Isolation.mitKopf(w.getResponseHeaders()));
        return w;
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration neu){
        super.onConfigurationChanged(neu);   // Capacitor setzt hier den Stil der Leisten neu, darum danach
        de.familyprojekt.fenster.TastenStreifen.anwenden(this);
    }
    @Override protected void load(){
        android.content.pm.PackageInfo provider=android.webkit.WebView.getCurrentWebViewPackage();
        int major=0;try{if(provider!=null)major=Integer.parseInt(provider.versionName.split("\\.")[0]);}catch(Exception malformed){/* Treat unknown provider as requiring an update. */}
        if(major<120){showRuntimeNotice();return;}
        super.load();
    }
    private void showRuntimeNotice(){
        runtimeNotice=true;
        String lang=java.util.Locale.getDefault().getLanguage();int n="en".equals(lang)?1:"ru".equals(lang)?2:"ar".equals(lang)?3:0;
        String[] body={
            "Bitte Android System WebView bzw. Chrome aktualisieren und die App danach neu starten. Die vollständige PDF- und Schutzfunktion benötigt eine aktuelle Systemkomponente (ab Version 120). Vorhandene Dokumente und Tresore bleiben erhalten.",
            "Update Android System WebView or Chrome, then restart the app. Complete PDF and security functionality needs a current system component (version 120 or later). Existing documents and vaults are retained.",
            "Обновите Android System WebView или Chrome и перезапустите приложение. Для PDF и защитных функций нужна актуальная версия компонента (120 или новее). Документы и хранилища сохраняются.",
            "حدّث Android System WebView أو Chrome ثم أعد تشغيل التطبيق. تحتاج وظائف PDF والحماية الكاملة إلى مكوّن نظام حديث (الإصدار 120 أو أحدث). تبقى المستندات والخزن محفوظة."
        };
        android.widget.LinearLayout layout=new android.widget.LinearLayout(this);layout.setOrientation(android.widget.LinearLayout.VERTICAL);int padding=(int)(24*getResources().getDisplayMetrics().density);layout.setPadding(padding,padding,padding,padding);
        android.widget.TextView title=new android.widget.TextView(this),text=new android.widget.TextView(this);title.setText("Workflow PDF Pro");title.setTextSize(24);text.setText(body[n]);text.setTextSize(17);
        android.widget.Button update=new android.widget.Button(this),retry=new android.widget.Button(this);update.setText(new String[]{"Systemkomponente aktualisieren","Update system component","Обновить системный компонент","تحديث مكوّن النظام"}[n]);retry.setText(new String[]{"Erneut prüfen","Check again","Проверить снова","التحقق مجدداً"}[n]);
        update.setOnClickListener(v->{
            android.content.pm.PackageInfo provider=android.webkit.WebView.getCurrentWebViewPackage();String name=provider==null?"com.google.android.webview":provider.packageName;
            try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("market://details?id="+name)));}
            catch(Exception missing){try{startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,android.net.Uri.parse("https://play.google.com/store/apps/details?id="+name)));}catch(Exception unavailable){/* Instructions remain visible. */}}
        });retry.setOnClickListener(v->recreate());layout.addView(title);layout.addView(text);layout.addView(update);layout.addView(retry);setContentView(layout);
    }
    @Override public void onSaveInstanceState(Bundle state){
        super.onSaveInstanceState(state);
        if(incomingReceipt!=null)state.putParcelable(RECEIPT_STATE,incomingReceipt);
    }
    @Override public void onStart(){super.onStart();if(falz!=null)falz.an();}
    /** Die Seite dieses Fensters wirklich beenden. Baut Android das Fenster neu auf (recreate), behält es den alten Rahmen, und Capacitor bekommt das Ablösen,
     *  bei dem es die WebView zerstört, nicht: die alte Seite lief unsichtbar weiter, schrieb womöglich noch und hielt die Sperre „nur ein Fenster je
     *  Ablage“ (native-vault.js) – die neue wartete für immer (Lauf 51299730331). Zweimal zerstören schadet nicht. */
    @Override public void onDestroy(){
        WebView alt=bridge==null?null:bridge.getWebView();
        super.onDestroy();
        if(aktuell==this){aktuell=null;de.familyprojekt.hintergrund.HintergrundSchluss.fensterWeg();}
        if(alt!=null){if(alt.getParent() instanceof android.view.ViewGroup)((android.view.ViewGroup)alt.getParent()).removeView(alt);alt.destroy();}
    }
    @Override public void onStop(){if(falz!=null)falz.aus();super.onStop();}
    @Override public void onResume(){
        super.onResume();
        ChromeRuntime.MAIN.post(()->{
            ChromeRuntime.Item item=ChromeRuntime.current;
            if(item!=null&&item.needsOpen)try{ChromeRuntime.open(this,item);}catch(Exception error){ChromeRuntime.stop(item.session.id,error.getMessage());}
        });
    }
    android.content.Intent incomingForLaunch(android.content.Intent delivered){
        if(restoreIncoming){restoreIncoming=false;return incomingReceipt;}return delivered;
    }
    void rememberIncoming(android.content.Intent receipt){incomingReceipt=receipt;}
    android.content.Intent currentIncoming(){return incomingReceipt;}
}
