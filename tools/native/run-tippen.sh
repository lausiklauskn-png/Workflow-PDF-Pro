#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
sleep 30; adb shell settings put secure show_ime_with_hard_keyboard $(case $STAND in *fenster*) echo 0;; *) echo 1;; esac); adb logcat -G 16M; adb logcat -c; adb shell settings get secure default_input_method; adb shell settings get secure show_ime_with_hard_keyboard
(adb logcat -v time WFP-Geraete:I '*:S' > /tmp/alles.txt) & lg=$!
case "$STAND" in *last) for k in $(seq 1 $(nproc)); do yes > /dev/null & done;; esac
timeout 2700 adb shell am instrument -w -r -e ort "${STAND%-last}" -e min 35 -e class de.familyprojekt.workflowpdf.pro.NativeTippenMessTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
sleep 3; kill $(jobs -p) 2>/dev/null; echo "== Werte"; grep -E "ERGEBNIS|VERLOREN|VERSCHOBEN|LEEREN|KEINE TASTATUR|SPUR|SYS " /tmp/alles.txt | sed -E 's/WFP-Geraete *\( *[0-9]+\)//' | head -1500; sed -n '/^There w/,$p' /tmp/t.txt | head -15; grep -q '^OK (' /tmp/t.txt
