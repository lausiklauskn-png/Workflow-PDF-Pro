package de.familyprojekt.workflowpdf.pro;

import android.app.Activity;
import android.webkit.WebView;
import androidx.core.util.Consumer;
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter;
import androidx.window.layout.DisplayFeature;
import androidx.window.layout.FoldingFeature;
import androidx.window.layout.WindowInfoTracker;
import androidx.window.layout.WindowLayoutInfo;

/**
 * Falz eines halb geklappten Geräts an die Seite melden (native/native-fenster.js, WPPFenster.vonAndroid). Die WebView selbst liefert
 * viewport.segments nicht (gemessen mit WebView 133 und 145 im Emulator). Flach aufgeklappt oder ohne Falz: null, nichts ändert sich.
 * Kennt das Gerät den Fensterdienst nicht (älteres Android ab 8, Hersteller ohne die Erweiterung) oder wirft er, passiert einfach nichts.
 */
final class Falz {
    private final Activity activity; private final WebView web; private WindowInfoTrackerCallbackAdapter melder;
    private final Consumer<WindowLayoutInfo> hoerer = this::neu; private String stand = "null";
    Falz(Activity activity, WebView web) { this.activity = activity; this.web = web; ohneFolgen(() -> melder = new WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(activity))); }
    static void log(String t) { android.util.Log.i("WFP-Geraete", "FALZ-JAVA " + t); }
    int meldungen;
    void an() { log("an()"); if (melder != null) ohneFolgen(() -> melder.addWindowLayoutInfoListener(activity, androidx.core.content.ContextCompat.getMainExecutor(activity), hoerer)); }
    void aus() { log("aus()"); if (melder != null) ohneFolgen(() -> melder.removeWindowLayoutInfoListener(hoerer)); }
    /** Der Falz ist eine Zugabe: ein Fehler darin (auch fehlende Klassen) darf die App nie aufhalten. */
    static boolean ohneFolgen(Runnable tun) { try { tun.run(); return true; } catch (Exception | LinkageError fehler) { return false; } }
    private void neu(WindowLayoutInfo info) { meldungen++; log("Ereignis " + meldungen + " " + info + " Fenster " + web.getRootView().getWidth() + "x" + web.getRootView().getHeight()); ohneFolgen(() -> lesen(info)); }
    private void lesen(WindowLayoutInfo info) {
        String s = "null"; int[] ort = new int[2]; web.getLocationInWindow(ort);
        for (DisplayFeature f : info.getDisplayFeatures()) if (f instanceof FoldingFeature) {
            FoldingFeature k = (FoldingFeature) f; if (!k.isSeparating() && k.getState() != FoldingFeature.State.HALF_OPENED) continue;
            boolean senkrecht = k.getOrientation() == FoldingFeature.Orientation.VERTICAL; android.graphics.Rect r = k.getBounds();
            s = teil(senkrecht, senkrecht ? r.left : r.top, senkrecht ? r.right : r.bottom, senkrecht ? ort[0] : ort[1], activity.getResources().getDisplayMetrics().density);
        }
        stand = s; melden();
    }
    /** Auch nach jedem Laden der Seite: sie kennt den Stand sonst nicht. */
    void melden() { log("an Seite " + stand); web.evaluateJavascript("window.WPPFenster&&WPPFenster.vonAndroid(" + stand + ");true", null); }
    /** Fensterpunkte in CSS-Pixel der Seite. */
    static String teil(boolean senkrecht, int von, int bis, int seiteAb, float dichte) {
        return "{\"art\":\"" + (senkrecht ? "senkrecht" : "waagerecht") + "\",\"von\":" + Math.round((von - seiteAb) / dichte) + ",\"bis\":" + Math.round((bis - seiteAb) / dichte) + "}";
    }
}
