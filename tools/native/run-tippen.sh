#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
sleep 30; adb logcat -G 16M; adb shell settings get secure default_input_method; adb shell settings get secure show_ime_with_hard_keyboard; adb logcat -c
timeout 1500 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeGboardTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
adb logcat -d -v raw WFP-Geraete:I '*:S' | grep -E '^(BEFUND|FOTO|LAGE|IMM|SPUR|START)' | cut -c1-3300; sed -n '/^There w/,$p' /tmp/t.txt | head -8; tail -3 /tmp/t.txt
