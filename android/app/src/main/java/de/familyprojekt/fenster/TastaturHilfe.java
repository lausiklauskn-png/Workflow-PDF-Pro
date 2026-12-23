package de.familyprojekt.fenster;

import android.app.Activity;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.MotionEvent;
import android.view.ViewConfiguration;
import android.view.inputmethod.InputMethodManager;
import android.webkit.WebView;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

/**
 * Hilft nach, wenn die Bildschirmtastatur nach dem Antippen eines Textfelds nicht aufgeht (23.12.2026).
 *
 * Gemessen (Emulator, Android 16 und 17, auch mit 1.0.32): Das Feld hat den Fokus, aber die WebView hat Android keine Eingabeverbindung gegeben und die
 * Tastatur nie angefordert. In einem Fenster ohne Code der App kam das in 240 Starts nicht vor. Hier wird die Verbindung EINMAL je Tipp neu verlangt.
 *
 * Nie: ohne Tipp auf ein beschreibbares Textfeld · wenn die Tastatur seit dem Tipp schon zu sehen war (dann hat die Person sie geschlossen) · mit
 * angeschlossener Tastatur (DeX), außer Android soll die Bildschirmtastatur trotzdem zeigen · öfter als einmal je Tipp oder Umbau.
 * Nach einem Umbau wird nur eine fehlende Verbindung erneuert; eine gesunde bleibt unberührt, sonst ginge ein angefangenes Wort verloren.
 */
public final class TastaturHilfe {
    /** Für Messungen: AUS = wie bisher, KRANK = nur bei fehlender Verbindung (Vorgabe), IMMER = nach jedem Umbau erneuern. */
    public static final int AUS = 0, KRANK = 1, IMMER = 2;
    public static volatile int modus = KRANK;
    static final long NACH_TIPP = 650, RUHE = 700, SCHRITT = 50;

    private final Activity app; private final WebView web; private final InputMethodManager imm; private final Handler faden = new Handler(Looper.getMainLooper());
    private float x0, y0; private long ab; private int tippNr; private boolean gesehen, warOffen; private int breite;

    public TastaturHilfe(Activity app, WebView web) {
        this.app = app; this.web = web; imm = (InputMethodManager) app.getSystemService(Context.INPUT_METHOD_SERVICE);
        web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> { if (offen()) warOffen = true; if (r - l != breite) { breite = r - l; umbau(); } });
    }

    /** Aus Activity.dispatchTouchEvent; verändert das Ereignis nicht. */
    public void beruehrt(MotionEvent e) {
        if (modus == AUS) return;
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) { x0 = e.getRawX(); y0 = e.getRawY(); ab = e.getEventTime(); tippNr++; return; }
        if (e.getActionMasked() == MotionEvent.ACTION_POINTER_DOWN) { ab = 0; return; }
        if (e.getActionMasked() != MotionEvent.ACTION_UP || !istTipp(e.getRawX() - x0, e.getRawY() - y0, e.getEventTime() - ab, ViewConfiguration.get(app).getScaledTouchSlop())) return;
        final int nr = tippNr; int[] o = new int[2]; web.getLocationOnScreen(o); float d = app.getResources().getDisplayMetrics().density; gesehen = offen();
        if (gesehen) return;
        web.evaluateJavascript(BESCHREIBBAR + "(document.elementFromPoint(" + (e.getRawX() - o[0]) / d + "," + (e.getRawY() - o[1]) / d + "))", ja -> { if ("true".equals(ja) && nr == tippNr) warten(nr, NACH_TIPP); });
    }

    private void warten(int nr, long rest) {
        if (nr != tippNr) return;
        if (offen()) { gesehen = true; return; }
        if (rest > 0) { faden.postDelayed(() -> warten(nr, rest - SCHRITT), SCHRITT); return; }
        web.evaluateJavascript(BESCHREIBBAR + "(document.activeElement)", ja -> {
            if (nr != tippNr || !darfHelfen("true".equals(ja), web.hasFocus() && web.hasWindowFocus(), offen(), gesehen, tastaturAngeschlossen(), trotzdemZeigen())) return;
            boolean verbunden = imm.isAcceptingText(); if (!verbunden) imm.restartInput(web);
            imm.showSoftInput(web, InputMethodManager.SHOW_IMPLICIT); Log.i("WPP-Tastatur", "nachgeholfen nach Tipp, Verbindung war " + (verbunden ? "da" : "weg"));
        });
    }

    private int umbauNr;
    private void umbau() { final int nr = ++umbauNr; if (modus != AUS) faden.postDelayed(() -> nachUmbau(nr), RUHE); }
    private void nachUmbau(int nr) {
        if (nr != umbauNr || !warOffen) return;   // Fenster noch nicht ruhig, oder hier war nie eine Bildschirmtastatur im Spiel
        web.evaluateJavascript(BESCHREIBBAR + "(document.activeElement)", ja -> {
            if (nr != umbauNr || !"true".equals(ja) || !web.hasFocus() || !web.hasWindowFocus() || !offen()) return;
            boolean verbunden = imm.isAcceptingText(); if (verbunden && modus != IMMER) return;
            imm.restartInput(web); Log.i("WPP-Tastatur", "Verbindung nach Umbau erneuert, war " + (verbunden ? "da" : "weg"));
        });
    }

    private boolean offen() { WindowInsetsCompat i = ViewCompat.getRootWindowInsets(app.getWindow().getDecorView()); return i != null && i.isVisible(WindowInsetsCompat.Type.ime()); }
    private boolean tastaturAngeschlossen() { Configuration c = app.getResources().getConfiguration(); return c.keyboard != Configuration.KEYBOARD_NOKEYS && c.hardKeyboardHidden != Configuration.HARDKEYBOARDHIDDEN_YES; }
    /** Einstellung „Bildschirmtastatur trotz angeschlossener Tastatur zeigen“; darf die App sie nicht lesen, gilt sie als aus. */
    private boolean trotzdemZeigen() { try { return Settings.Secure.getInt(app.getContentResolver(), "show_ime_with_hard_keyboard", 0) == 1; } catch (RuntimeException e) { return false; } }

    static boolean istTipp(float dx, float dy, long ms, int spiel) { return ms >= 0 && ms < 500 && dx * dx + dy * dy <= (float) spiel * spiel; }
    static boolean darfHelfen(boolean beschreibbar, boolean fokus, boolean offen, boolean schonGesehen, boolean angeschlossen, boolean trotzdem) {
        return beschreibbar && fokus && !offen && !schonGesehen && (!angeschlossen || trotzdem);
    }
    /** Nur Felder, für die Android wirklich eine Tastatur zeigt: nicht nur lesbar, nicht gesperrt, nicht inputmode=none, keine Haken, Regler oder Datumswähler. */
    static final String BESCHREIBBAR = "(e=>{e=e&&e.closest?e.closest('input,textarea,[contenteditable]'):null;if(!e||e.readOnly||e.disabled||e.inputMode==='none')return false;"
        + "return e.tagName==='TEXTAREA'||e.tagName==='INPUT'&&/^(text|search|url|tel|email|password|number)$/.test(e.type)||e.isContentEditable===true})";
}
