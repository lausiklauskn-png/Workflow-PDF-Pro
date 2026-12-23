#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk
GITHUB_SHA=$(python3 -c "import json;print(json.load(open('work/webview-runtime/manifest.json'))['commit'])") python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
adb logcat -G 16M; adb logcat -c
timeout 3600 adb shell am instrument -w -r -e min 45 -e class de.familyprojekt.workflowpdf.pro.NativeGeraeteTest#schriftMessen "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1; tail -4 /tmp/t.txt
adb logcat -d -v time > /tmp/l.txt; echo "=== ERGEBNIS"; grep "WFP-Geraete" /tmp/l.txt | grep -E "ZU lauf|FEHLT|NACH EINEM|ABGEBR" | cut -c1-1000 | head -60; grep ZWISCHENSTAND /tmp/l.txt | tail -2
echo "=== DAVOR"; for z in $(grep -n "ZU lauf" /tmp/l.txt | head -3 | cut -d: -f1); do echo "--- $z"; sed -n "$((z>500?z-500:1)),${z}p" /tmp/l.txt | grep -iE "input|ime|WFP-Ger|Skipped|WPP-" | cut -c1-260 | tail -60; done; grep -q '^OK (' /tmp/t.txt
