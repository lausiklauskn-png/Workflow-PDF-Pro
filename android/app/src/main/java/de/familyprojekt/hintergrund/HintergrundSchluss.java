package de.familyprojekt.hintergrund;

/** App-eigen (nicht Teil des gemeinsamen Bausteins): Wird das Fenster abgebaut, rechnet keine Seite mehr, und kein „ende“ kommt je.
 *  Ohne dies blieben Mitteilung und Wachhalter stehen, bis er nach 30 Minuten von selbst abläuft; „Anhalten“ erreichte niemanden mehr.
 *  Baut Android das Fenster nur neu auf, meldet die neue Seite ihre Aufgaben selbst wieder an. Nur auf dem Hauptfaden rufen. */
public final class HintergrundSchluss {
    private HintergrundSchluss() { }
    public static void fensterWeg() { ProHintergrundPlugin.AUFGABEN.clear(); ProHintergrundDienst.anhalten(); }
}
