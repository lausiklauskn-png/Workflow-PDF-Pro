package de.familyprojekt.workflowpdf.pro;

import android.app.Activity;
import android.content.*;
import android.os.*;
import android.util.Log;
import android.view.KeyEvent;
import android.webkit.WebView;

/** MESSUNG: Web-Ansicht mit einem einzigen Textfeld, eigener Prozess, kein Code der App. */
public final class NacktesFenster extends Activity {
    static final String FRAGE = "de.familyprojekt.NACKT_FRAGE", LEEREN = "de.familyprojekt.NACKT_LEEREN"; private WebView w;
    private final BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) {
        if (LEEREN.equals(i.getAction())) w.evaluateJavascript("n.blur();setTimeout(()=>n.value='',250);1", null);
        else { String nr = i.getStringExtra("n"); w.evaluateJavascript("L.slice(-16).join(' | ')", v -> Log.i("WFP-Nackt", "SPUR " + v)); w.evaluateJavascript("n.value", v -> Log.i("WFP-Nackt", "WERT " + nr + " [" + v.substring(1, v.length() - 1) + "]")); } } };
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); Log.i("WFP-Nackt", "AUFGABE " + getTaskId()); w = new WebView(this); w.getSettings().setJavaScriptEnabled(true); setContentView(w); w.setFitsSystemWindows(true);
        w.loadDataWithBaseURL("https://localhost/", "<!doctype html><meta name=viewport content='width=device-width'><textarea id=n style='position:fixed;left:5%;top:20px;width:90%;height:160px;font-size:18px'></textarea><script>L=[];for(const t of ['input','compositionstart','compositionupdate','compositionend'])n.addEventListener(t,e=>L.push(Math.round(performance.now())+' '+t+' N '+(e.inputType||'')+' '+JSON.stringify(e.data)+' '+n.value+' marke '+n.selectionStart));addEventListener('resize',()=>{L.push('resize '+innerWidth+'x'+innerHeight);const b=performance.now()+" + getIntent().getIntExtra("bremse", 0) + ";while(performance.now()<b);})</script>", "text/html", "utf-8", null);
        IntentFilter f = new IntentFilter(FRAGE); f.addAction(LEEREN); if (Build.VERSION.SDK_INT >= 33) registerReceiver(r, f, RECEIVER_EXPORTED); else registerReceiver(r, f);
    }
    @Override public boolean dispatchKeyEvent(KeyEvent k) { Log.i("WFP-Geraete", "TASTE am Fenster " + (k.getAction() == 0 ? "ab " : "auf ") + k.getKeyCode()); return super.dispatchKeyEvent(k); }
    @Override public void onWindowFocusChanged(boolean a) { super.onWindowFocusChanged(a); Log.i("WFP-Geraete", "TASTE Fokus " + a); }
    @Override protected void onDestroy() { unregisterReceiver(r); super.onDestroy(); }
}
