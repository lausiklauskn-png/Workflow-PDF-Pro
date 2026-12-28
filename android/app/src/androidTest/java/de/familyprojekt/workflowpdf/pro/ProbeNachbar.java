package de.familyprojekt.workflowpdf.pro;

import android.app.Activity;
import android.os.Bundle;
import android.widget.EditText;

/** Eine andere App mit offener Bildschirmtastatur, z. B. eine Nachricht, die man gerade schreibt. Nur im Prüf-Paket (NativeTastaturRueckwegTest). */
public final class ProbeNachbar extends Activity {
    @Override protected void onCreate(Bundle b) { super.onCreate(b); EditText e = new EditText(this); e.setText("Nachbar"); setContentView(e); e.requestFocus(); }
}
