package de.familyprojekt.workflowpdf.pro;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Messung auf Zuruf, keine Probe der normalen Reihe: braucht einen eigens eingerichteten Emulator.
 * android/app/build.gradle nimmt solche Klassen aus der Reihe (notAnnotation). So bleibt die Freigabeprüfung streng:
 * dort darf nichts übersprungen werden (tools/native/assert-native-results.mjs).
 * Messen: adb shell am instrument -w -e class de.familyprojekt.workflowpdf.pro.NativeFreiesFensterTest -e stand neu …
 */
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Messlauf { }
