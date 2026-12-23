#!/usr/bin/env bash
# Taste erst NACH der Drehung: 500, 1000, 2000 ms, dazu 0 = Taste davor (Vergleich). Je 9 min.
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk; rot=0
[[ "$STAND" != *-31 ]] || python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
sleep 30; adb logcat -G 16M; adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell settings get secure default_input_method; for n in 0 500 1000 2000; do adb logcat -c
  timeout 900 adb shell am instrument -w -r -e ort "${STAND%-*}" -e min 9 -e nach $n -e class de.familyprojekt.workflowpdf.pro.NativeTippenMessTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
  grep -q '^OK (' /tmp/t.txt || { rot=1; sed -n '/^There w/,$p' /tmp/t.txt | head -8; }
  adb logcat -d -v raw WFP-Geraete:I '*:S' | grep -E 'ERGEBNIS|VERLOREN|VERSCHOBEN|SPUR|LEEREN' | cut -c1-2600
done; exit $rot
