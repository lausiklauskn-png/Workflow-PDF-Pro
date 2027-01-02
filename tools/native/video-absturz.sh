#!/usr/bin/env bash
# Nur Fehlersuche: die Video-Probe allein, dreimal, mit ganzem Mitschnitt.
P=de.familyprojekt.workflowpdf.pro
adb logcat -c; adb logcat -v time > /tmp/alles.txt 2>&1 &
adb install -r -g android/app/build/outputs/apk/debug/app-debug.apk
adb install -r -g android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
T=$(adb shell pm list instrumentation | grep workflowpdf | sed 's/instrumentation:\([^ ]*\).*/\1/' | head -1 | tr -d '\r'); echo "Probe: $T"
[ "$1" = ohne-netz ] && { adb shell svc wifi disable; adb shell svc data disable; sleep 5; }
for i in 1 2 3; do echo "-- Durchgang $i"; timeout 240 adb shell am instrument -w -e class $P.NativeVideoHandbuchTest "$T" 2>&1 | tee -a /tmp/probe.txt | tail -12; timeout 10 adb get-state || { echo "EMULATOR WEG nach Durchgang $i"; exit 1; }; done
grep -q "FAILURES\|INSTRUMENTATION_FAILED\|crashed" /tmp/probe.txt && exit 1; exit 0
