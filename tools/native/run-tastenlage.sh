#!/usr/bin/env bash
# Liegen die drei Tasten auf der Seite? NativeTastenLageTest mit der mitgebrachten WebView; Bilder als base64 im Protokoll.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
lauf="$1"; app=de.familyprojekt.workflowpdf.pro.debug; raus="work/tasten/$lauf"; mkdir -p "$raus"; a=android/app/build/outputs/apk
einbauen(){ local v; for v in 1 2 3 4; do timeout 90 adb install -r -t -d "$1" && return 0; sleep 12; done; return 1; }
python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
einbauen "$(ls $a/androidTest/debug/*.apk | head -1)" && einbauen $a/debug/app-debug.apk || exit 1
adb logcat -c; echo "== Leisten vorher"; adb shell cmd overlay list | grep navbar; adb shell settings get secure navigation_mode
timeout 600 adb shell am instrument -w -r -e stand neu -e class de.familyprojekt.workflowpdf.pro.NativeTastenLageTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/neu.txt" 2>&1
echo "== Werte"; timeout 30 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p'
rot=0; if grep -q '^OK (' "$raus/neu.txt"; then echo "TASTENLAGE gruen"; else echo "TASTENLAGE ROT"; sed -n '/^There w/,$p' "$raus/neu.txt" | head -20; rot=1; fi
for b in $(adb shell run-as "$app" ls files/tasten 2>/dev/null | tr -d '\r'); do adb exec-out run-as "$app" cat "files/tasten/$b" > "$raus/$b"; convert "$raus/$b" -quality 60 "$raus/${b%.png}.jpg" 2>/dev/null || cp "$raus/$b" "$raus/${b%.png}.jpg"
  echo "BILD-ANFANG $lauf-${b%.png}.jpg"; base64 -w 900 "$raus/${b%.png}.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; done
exit $rot
