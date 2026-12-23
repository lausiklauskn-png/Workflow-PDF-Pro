package de.familyprojekt.workflowpdf.pro;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import androidx.test.runner.AndroidJUnitRunner;

/** MESSUNG: startet statt MainActivity eine gleiche, die der WebView für kurze Zeit den Tastaturdienst vorenthält. Dann bleibt genau die Meldung aus, die
 *  im echten Fehler fehlt (restartInput und showSoftInput der WebView). App-Code und Capacitor bekommen den Dienst weiter. */
public final class KrankRunner extends AndroidJUnitRunner {
    static volatile boolean krank; static volatile int verweigert;
    public static final class Krank extends MainActivity {
        @Override public Object getSystemService(String name) {
            if (krank && Context.INPUT_METHOD_SERVICE.equals(name)) for (StackTraceElement e : new Throwable().getStackTrace()) { String c = e.getClassName();
                if (c.startsWith("de.familyprojekt.workflowpdf.pro.KrankRunner") || c.startsWith("android.") || c.startsWith("java.") || c.startsWith("androidx.")) continue;
                if (c.startsWith("de.familyprojekt.") || c.startsWith("com.getcapacitor.")) break;
                verweigert++; return null; }
            return super.getSystemService(name);
        }
    }
    @Override public Activity newActivity(ClassLoader cl, String klasse, Intent i) throws InstantiationException, IllegalAccessException, ClassNotFoundException {
        if (klasse.equals(MainActivity.class.getName())) return new Krank(); return super.newActivity(cl, klasse, i);
    }
}
