package de.familyprojekt.workflowpdf.pro;

import android.net.Uri;
import android.view.*;
import android.view.inspector.WindowInspector;
import android.widget.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import com.getcapacitor.*;
import java.lang.reflect.Method;
import java.util.*;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

/**
 * Passwort-, Namens- und Ersatzschlüssel-Fenster nehmen schon den allerersten Tipp an (Fund BookLedgerPro 26.12.2026): getippt wird im selben Zug, in dem das
 * Fenster erscheint. Vorher traf so ein Tipp den Standard-Knopf: das Fenster ging zu, und die Anfrage blieb ohne Antwort.
 */
@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // WindowInspector
public class NativeFensterTippTest {
    private static final class Anfrage extends PluginCall {
        final List<String> antworten = Collections.synchronizedList(new ArrayList<>());
        Anfrage() { super(null, "WorkflowVault", "probe", "probe", new JSObject().put("language", "de")); }
        @Override public void resolve(JSObject d) { antworten.add(String.valueOf(d)); }
        @Override public void reject(String m) { antworten.add("abgelehnt: " + m); }
        @Override public void reject(String m, String c) { antworten.add("abgelehnt: " + c); }
    }
    private static <T extends View> T finde(View v, Class<T> art) {
        if (art.isInstance(v)) return art.cast(v);
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) { T t = finde(((ViewGroup) v).getChildAt(i), art); if (t != null) return t; }
        return null;
    }
    private static String texte(View v) {
        StringBuilder s = new StringBuilder(v instanceof TextView ? ((TextView) v).getText() + "\n" : "");
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) s.append(texte(((ViewGroup) v).getChildAt(i)));
        return s.toString();
    }
    /** Das Fenster mit OK-Knopf und diesem Titel; UI-Thread */
    private static View fenster(String titel) { for (View w : WindowInspector.getGlobalWindowViews()) if (w.findViewById(android.R.id.button1) != null && texte(w).contains(titel)) return w; return null; }
    private static void ruf(ProVaultPlugin p, String name, Object... werte) {
        try {
            for (Method m : ProVaultPlugin.class.getDeclaredMethods()) if (m.getName().equals(name) && m.getParameterCount() == werte.length) { m.setAccessible(true); m.invoke(p, werte); return; }
            throw new NoSuchMethodException(name);
        } catch (ReflectiveOperationException e) { throw new AssertionError(name + ": " + (e.getCause() == null ? e : e.getCause()), e); }
    }
    private static ProVaultPlugin plugin(MainActivity a) { return (ProVaultPlugin) a.getBridge().getPlugin("WorkflowVault").getInstance(); }
    private static void warten() { InstrumentationRegistry.getInstrumentation().waitForIdleSync(); }

    private void ersterTipp(ActivityScenario<MainActivity> s, String titel, String hinweis, String eingabe, String methode, java.util.function.Function<Anfrage, Object[]> werte) {
        Anfrage a = new Anfrage();
        s.onActivity(act -> {
            ruf(plugin(act), methode, werte.apply(a)); View w = fenster(titel); assertNotNull(titel + ": Fenster ist da", w);
            if (eingabe != null) finde(w, EditText.class).setText(eingabe);
            w.findViewById(android.R.id.button1).performClick();
        });
        warten();
        s.onActivity(act -> {
            View w = fenster(titel); assertNotNull(titel + ": ein sehr früher Tipp lässt das Fenster offen", w); assertTrue(titel + ": sagt den Grund: " + texte(w), texte(w).contains(hinweis));
            assertEquals(titel + ": noch keine Antwort", Collections.emptyList(), a.antworten); w.findViewById(android.R.id.button2).performClick();
        });
        warten();
        s.onActivity(act -> assertNull(titel + ": Abbrechen schließt", fenster(titel))); assertEquals(titel + ": genau eine Antwort", 1, a.antworten.size()); assertTrue(a.antworten.get(0), a.antworten.get(0).matches(".*(cancelled|abgebrochen).*"));
    }

    @Test public void derErsteTippGiltInJedemFenster() {
        Uri baum = Uri.parse("content://de.familyprojekt.erfunden/tree/x");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            ersterTipp(s, wort("WORDS", 0), wort("WORDS", 8), null, "password", a -> new Object[] { a, null, null, 0 });
            ersterTipp(s, wort("R_WORDS", 1), wort("R_WORDS", 10), null, "recoveryDialog", a -> new Object[] { a, null, null, 1, 0 });
            ersterTipp(s, wort("T_WORDS", 0), wort("WORDS", 8), null, "tresorPasswort", a -> new Object[] { a, null, true });
            ersterTipp(s, wort("E_WORDS", 2), wort("E_WORDS", 4), "a/b", "einrichtenName", a -> new Object[] { a, baum, null, null, null });
            ersterTipp(s, wort("E_WORDS", 0), wort("WORDS", 8), null, "einrichtenPasswort", a -> new Object[] { a, baum, null, null, "Erfunden", false, false, "Erfunden" });
            // Ersatzschlüssel: „Fertig“ ist vom ersten Augenblick an gesperrt, bis der Haken sitzt
            Anfrage a = new Anfrage(); String titel = wort("R_WORDS", 12);
            s.onActivity(act -> {
                ruf(plugin(act), "showShares", a, new ArrayList<>(Arrays.asList("ERFUNDEN-1", "ERFUNDEN-2")), new JSONObject(), 0); View w = fenster(titel); assertNotNull(w); assertFalse("„Fertig“ sofort gesperrt", w.findViewById(android.R.id.button1).isEnabled());
                finde(w, CheckBox.class).setChecked(true); assertTrue(w.findViewById(android.R.id.button1).isEnabled()); w.findViewById(android.R.id.button1).performClick();
            });
            warten(); s.onActivity(act -> assertNull(fenster(titel))); assertEquals(1, a.antworten.size()); assertTrue(a.antworten.get(0), a.antworten.get(0).contains("\"created\":true"));
        }
    }
    /** Deutscher Text aus den Tafeln des Plugins: die Probe nennt keinen Wortlaut doppelt */
    private static String wort(String tafel, int zeile) {
        try { java.lang.reflect.Field f = ProVaultPlugin.class.getDeclaredField(tafel); f.setAccessible(true); return ((String[][]) f.get(null))[zeile][0]; } catch (ReflectiveOperationException e) { throw new AssertionError(tafel, e); }
    }
}
