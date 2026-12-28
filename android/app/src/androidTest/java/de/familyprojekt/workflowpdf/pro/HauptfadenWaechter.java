package de.familyprojekt.workflowpdf.pro;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import org.junit.runner.Description;
import org.junit.runner.Result;
import org.junit.runner.notification.RunListener;

/**
 * Misst nur, ändert an keiner Probe etwas: fragt den Haupt-Faden der App zweimal je Sekunde und schreibt mit, wo er steht, wenn er länger als 1,5 s nicht
 * antwortet. Grund: Nimmt ein Fenster 5 s lang keine Eingabe an, beendet Android eine laufende Probe sofort („keyDispatchingTimedOut“) und schreibt dann keinen
 * eigenen Bericht. Steht hier zu der Zeit nichts, lag es nicht an unserem Haupt-Faden.
 */
public final class HauptfadenWaechter extends RunListener {
    private static final String MARKE = "WFP-Hauptfaden";
    private volatile boolean ende; private volatile String probe = "vor der ersten Probe";

    @Override public void testRunStarted(Description d) {
        Thread t = new Thread(this::wachen, MARKE); t.setDaemon(true); t.setPriority(Thread.MAX_PRIORITY); t.start(); Log.i(MARKE, "wacht");
    }
    @Override public void testStarted(Description d) { probe = d.getMethodName(); Log.i(MARKE, "Probe " + probe); }
    @Override public void testRunFinished(Result r) { ende = true; }

    private void wachen() {
        Handler haupt = new Handler(Looper.getMainLooper());
        while (!ende) {
            final long[] antwort = {0}; final Object schloss = new Object(); long start = SystemClock.uptimeMillis(), gemeldet = 0;
            haupt.postAtFrontOfQueue(() -> { synchronized (schloss) { antwort[0] = SystemClock.uptimeMillis(); schloss.notifyAll(); } });
            synchronized (schloss) {
                while (antwort[0] == 0 && !ende) {
                    try { schloss.wait(500); } catch (InterruptedException e) { return; }
                    long wartet = SystemClock.uptimeMillis() - start;
                    if (antwort[0] == 0 && wartet >= 1500 && wartet - gemeldet >= 1000) { gemeldet = wartet; stapel(wartet); }
                }
            }
            if (gemeldet > 0) Log.w(MARKE, "wieder da nach " + (antwort[0] - start) + " ms in " + probe);
            SystemClock.sleep(500);
        }
    }
    private void stapel(long wartet) {
        StringBuilder s = new StringBuilder("ANTWORTET NICHT seit " + wartet + " ms in " + probe);
        int n = 0; for (StackTraceElement e : Looper.getMainLooper().getThread().getStackTrace()) if (n++ < 30) s.append("\n  ").append(e);
        Log.w(MARKE, s.toString());
    }
}
