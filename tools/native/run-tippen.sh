#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
sleep 25; adb logcat -G 16M; adb shell settings put secure show_ime_with_hard_keyboard 1; adb logcat -c
timeout 1500 adb shell am instrument -w -r -e class "de.familyprojekt.workflowpdf.pro.NativeKrankTest#$STAND" "$app.test/de.familyprojekt.workflowpdf.pro.KrankRunner" > /tmp/t.txt 2>&1
adb logcat -d -v time WFP-Geraete:I WPP-Tastatur:I '*:S' | sed -E 's/I\/(WFP-Geraete|WPP-Tastatur) *\( *[0-9]+\): /\1 /' | grep -vE "TASTATUR offen|onFinishInput" | cut -c1-900 | tail -400; sed -n '/^There w/,$p' /tmp/t.txt | head -8; tail -3 /tmp/t.txt; grep -q '^OK (' /tmp/t.txt
