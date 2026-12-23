#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk
python3 tools/native/webview-runtime.py install work/webview-runtime || echo "WebView-Einbau nicht möglich"
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
adb logcat -G 16M; adb logcat -c; P=de.familyprojekt.workflowpdf.pro
for t in NativeSprachMessung "NativeSpeechTest" "NativeSpeechTest"; do timeout 900 adb shell am instrument -w -r -e class $P.$t "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1; echo "PROBE $t: $(grep -E '^OK|^Tests run' /tmp/t.txt)"; sed -n '/^There w/,$p' /tmp/t.txt | head -12; done
adb logcat -d -v raw WPP-Mess:I '*:S'
echo "--- Android dazu"; adb logcat -d -v time | grep -iE "speech|recogni|soda|voicesearch|ServiceConnector" | grep -vE "WPP-Mess|Capacitor|TestRunner" | cut -c1-260 | tail -160
