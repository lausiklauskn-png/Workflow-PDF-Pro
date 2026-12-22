#!/usr/bin/env bash
# Freies Fenster auf Android 12/12L: alter Stand (1.0.31, main) gegen neuen, mit derselben WebView. Nur Messung: beide Stände laufen immer.
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
lauf="$1"; app=de.familyprojekt.workflowpdf.pro.debug; raus="work/tasten/$lauf"; mkdir -p "$raus"; rot=0; a=android/app/build/outputs/apk
einbauen(){ local v; for v in 1 2 3 4; do timeout 90 adb install -r -t -d "$1" && return 0; sleep 12; done; return 1; }
python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
adb shell settings put global enable_freeform_support 1; adb shell settings put global force_resizable_activities 1; adb reboot; sleep 5; timeout 180 adb wait-for-device
until [ "$(timeout 10 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done; sleep 15; adb shell input keyevent 82   # der Schalter für freie Fenster gilt erst nach einem Neustart
einbauen "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
for stand in alt mitte neu; do
  if [ $stand != neu ]; then einbauen $a/alt/app-$stand.apk || exit 1; else einbauen $a/debug/app-debug.apk || exit 1; fi
  adb logcat -c; adb shell run-as "$app" rm -rf files/tasten
  timeout 420 adb shell am instrument -w -r -e stand $stand -e class de.familyprojekt.workflowpdf.pro.NativeFreiesFensterTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > "$raus/$stand.txt" 2>&1
  echo "== Werte $stand"; timeout 30 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p'
  if grep -q '^OK (' "$raus/$stand.txt"; then echo "FREI $stand gruen"; else echo "FREI $stand ROT"; sed -n '/^There w/,$p' "$raus/$stand.txt" | head -20; [ $stand = neu ] && rot=1; fi
  mkdir -p "$raus/$stand"; for b in $(adb shell run-as "$app" ls files/tasten 2>/dev/null | tr -d '\r'); do adb exec-out run-as "$app" cat "files/tasten/$b" > "$raus/$stand/$b"; convert "$raus/$stand/$b" -quality 60 "$raus/$stand/${b%.png}.jpg" 2>/dev/null || cp "$raus/$stand/$b" "$raus/$stand/${b%.png}.jpg"
    echo "BILD-ANFANG $lauf-${b%.png}.jpg"; base64 -w 900 "$raus/$stand/${b%.png}.jpg" | sed 's/^/BILD /'; echo "BILD-ENDE"; done
done
exit $rot
