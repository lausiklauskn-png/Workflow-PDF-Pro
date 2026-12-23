package de.familyprojekt.workflowpdf.pro;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.inputmethodservice.InputMethodService;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;

/** Bildschirmtastatur der Geräteprobe. Sie schreibt wie eine echte Tastatur über die Eingabeverbindung und hält das angefangene Wort offen
 *  (setComposingText), bis Feld oder Schreibmarke wechseln. Sie gehört nur zum Prüf-Paket.
 *  Grund (gemessen 22./23.12.2026, Emulator API 35): „input text“ schickt die Taste an der Tastatur vorbei. Dreht das System in derselben
 *  Zehntelsekunde, schreibt die Tastatur des Emulators (LatinIME) danach ihren alten Wortstand über das Wort: die Schreibmarke steht falsch oder
 *  der letzte Buchstabe ist weg („abced“ wird wieder „abcd“; 60 von 60 mitgeschriebenen Fällen, die App schrieb dabei nichts). Es kommt auch in 1.0.32
 *  und selten in einem nackten Fenster ohne Code der App vor. Mit dieser Tastatur, die bei fremden Tasten still bleibt: 0 von 360.
 *  Bekannte Grenze der App, nicht behoben: Tippen mit angeschlossener Tastatur genau im Augenblick einer Drehung. */
public final class ProbeTastatur extends InputMethodService {
    static final String KENNUNG = "de.familyprojekt.workflowpdf.pro.ProbeTastatur", TIPPEN = "de.familyprojekt.PROBE_TIPPEN";
    private final Handler faden = new Handler(Looper.getMainLooper()); private String wort = ""; private long verbunden, getippt;
    private final BroadcastReceiver empfang = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { schreibe(i.getStringExtra("t"), System.nanoTime() + 8_000_000_000L); } };

    @Override public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(empfang, new IntentFilter(TIPPEN), Context.RECEIVER_EXPORTED); else registerReceiver(empfang, new IntentFilter(TIPPEN));
    }
    @Override public void onDestroy() { unregisterReceiver(empfang); super.onDestroy(); }
    @Override public View onCreateInputView() { 
        // feste Höhe: ohne sie füllt die Fläche den ganzen Schirm und die Seite behält 0 px
        View v = new View(this) { @Override protected void onMeasure(int w, int h) { setMeasuredDimension(MeasureSpec.getSize(w), Math.min(Math.round(220 * getResources().getDisplayMetrics().density), getResources().getDisplayMetrics().heightPixels / 2)); } };
        v.setBackgroundColor(0xFFB0BEC5); return v;
     }
    @Override public boolean onEvaluateFullscreenMode() { return false; }
    @Override public void onStartInput(EditorInfo a, boolean neu) { super.onStartInput(a, neu); verbunden = System.nanoTime(); Log.i("WFP-Geraete", "PRUEF-TASTATUR onStartInput neu=" + neu + " art=" + a.inputType + " wort=" + wort); if (verbunden - getippt < 2_000_000_000L) Log.i("WFP-Geraete", "TASTATUR Verbindung neu " + (verbunden - getippt) / 1_000_000 + " ms nach der letzten Taste"); InputConnection v = getCurrentInputConnection(); if (v != null) v.finishComposingText(); wort = ""; }   // nach dem Umbau ist das alte Wort im Feld noch offen: abschließen, sonst ersetzt es der nächste Buchstabe
    @Override public void onFinishInput() { Log.i("WFP-Geraete", "PRUEF-TASTATUR onFinishInput"); InputConnection v = getCurrentInputConnection(); if (v != null) v.finishComposingText(); wort = ""; super.onFinishInput(); }
    @Override public void onUpdateSelection(int as, int ae, int s, int e, int ks, int ke) { super.onUpdateSelection(as, ae, s, e, ks, ke); if (!wort.isEmpty() && (ke < 0 || s != ke || e != ke)) { InputConnection v = getCurrentInputConnection(); if (v != null) v.finishComposingText(); wort = ""; } }

    /** Wie ein Mensch nach dem Umbau: getippt wird erst, wenn die Tastatur zu sehen ist, ein Feld hat und Android die Verbindung seit 1 s nicht mehr
     *  erneuert hat. Ohne diese Ruhe fehlte 2-mal ein gleich nach dem Umbau geschriebener Buchstabe (API 31 und 36). Vermutung, nicht belegt: die alte
     *  Verbindung nahm ihn noch an; auf API 31 danach nicht wieder auszulösen (16 Runden mit, 16 ohne Ruhe). */
    private void schreibe(String t, long bis) {
        InputConnection v = getCurrentInputConnection();
        if (v == null || !isInputViewShown() || System.nanoTime() - verbunden < 1_000_000_000L) { if (System.nanoTime() < bis) faden.postDelayed(() -> schreibe(t, bis), 40); else Log.i("WFP-Geraete", "TASTATUR nicht zu sehen, nichts getippt: " + t); return; }
        wort += t; getippt = System.nanoTime(); Log.i("WFP-Geraete", "TASTATUR " + wort + " " + v.setComposingText(wort, 1));
    }
}
