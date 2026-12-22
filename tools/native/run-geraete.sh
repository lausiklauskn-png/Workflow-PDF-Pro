#!/usr/bin/env bash
# Geräteprobe auf dem laufenden Emulator: Klappen, Drehen, Fenstergröße, Schrift, Anzeigegröße, Sprache, Tastatur im Betrieb.
# Die Probe selbst ist NativeGeraeteTest; hier nur Einrichten, Starten und Befunde sichern. Aufruf: run-geraete.sh <Name des Laufs> [klapp]
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
lauf="$1"; bauart="${2:-}"; app=de.familyprojekt.workflowpdf.pro.debug; raus="work/geraete/$lauf"; mkdir -p "$raus"
notiz(){ python3 -c "import sys;t=open(sys.argv[2],errors='replace').read()[-9000:]
for o in range(0,len(t),3000):print('::notice title='+sys.argv[1]+'::'+t[o:o+3000].replace('%','%25').replace('\r','').replace('\n','%0A'))" "$1" "$2"; }
adb install -r -t "$(ls android/app/build/outputs/apk/debug/*.apk | head -1)" >/dev/null || exit 1
adb install -r -t "$(ls android/app/build/outputs/apk/androidTest/debug/*.apk | head -1)" >/dev/null || exit 1
adb shell settings put secure show_ime_with_hard_keyboard 1
{ echo "Lauf $lauf"; adb shell getprop ro.build.version.release; adb shell getconf PAGE_SIZE; adb shell wm size; adb shell wm density; adb shell cmd device_state print-states; adb shell dumpsys webviewupdate | grep -m1 'Current WebView'; } > "$raus/geraet.txt" 2>&1
if [ "$bauart" = klapp ]; then
  # Echter Klappsensor des Emulators (Winkelgeber), nicht nur eine gesetzte Fenstergröße.
  for a in fold unfold; do echo "== emu $a"; adb emu $a; sleep 4; adb shell cmd device_state print-state; adb shell dumpsys window displays | grep -m2 -E 'cur=|init='; adb shell dumpsys power | grep -m1 mWakefulness=; done >> "$raus/geraet.txt" 2>&1
fi
notiz "Gerät $lauf" "$raus/geraet.txt"
adb logcat -c || true
timeout 900 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeGeraeteTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/ergebnis.txt" 2>&1
timeout 30 adb logcat -d -v time '*:E' WFP-Geraete:I ActivityManager:I > "$raus/logcat.txt" 2>&1 || true
timeout 30 adb exec-out run-as "$app" sh -c 'cd files && tar cf - geraete 2>/dev/null' > "$raus/bilder.tar" 2>/dev/null || true
grep -oE 'WFP-Geraete.*' "$raus/logcat.txt" > "$raus/schritte.txt" || true
notiz "Schritte $lauf" "$raus/schritte.txt"
# „am instrument“ endet auch bei roten Proben mit 0: Ergebnis selbst lesen.
if grep -q '^OK (' "$raus/ergebnis.txt" && ! grep -qE 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' "$raus/ergebnis.txt"; then echo "Geräteprobe $lauf bestanden"; exit 0; fi
grep -vE '^INSTRUMENTATION_STATUS: (class|current|id|numtests|test)=|^INSTRUMENTATION_STATUS_CODE' "$raus/ergebnis.txt" | grep -vE '^\s+at (org\.junit|androidx|java|android)' | tail -80 > "$raus/fehler.txt"
notiz "Fehler $lauf" "$raus/fehler.txt"; cat "$raus/fehler.txt"; exit 1
