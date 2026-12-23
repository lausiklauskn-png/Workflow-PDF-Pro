#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk; rot=0
GITHUB_SHA=$(python3 -c "import json;print(json.load(open('work/webview-runtime/manifest.json'))['commit'])") python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
adb logcat -G 16M; adb logcat -c
for i in 1 2 3; do
  timeout 400 adb shell am instrument -w -r -e class de.familyprojekt.workflowpdf.pro.NativeVaultProductTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
  if grep -q '^OK (' /tmp/t.txt; then echo "DURCHGANG $i: gruen $(grep '^Time' /tmp/t.txt)"; else echo "DURCHGANG $i: ROT"; rot=1; grep -E "Timed out|AssertionError|FAILURES" /tmp/t.txt | head -4 | cut -c1-400; fi
done
adb logcat -d -v time | grep -E "FATAL|AndroidRuntime|destroyed WebView" | head -10
exit $rot
