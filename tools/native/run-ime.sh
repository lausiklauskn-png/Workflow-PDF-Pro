#!/usr/bin/env bash
# Wie oft und warum startet Android die Eingabe neu? Verlauf aus „dumpsys input_method“, alle 4 s eingesammelt.
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; sleep 30; adb logcat -G 16M
(( $2 % 2 )) && folge="neu alt eigen neu alt" || folge="alt neu eigen alt neu"
for v in $folge; do ort=$1; p=$v; [ $v = eigen ] && { ort=eigen; p=neu; }
  adb uninstall $app >/dev/null 2>&1; adb uninstall $app.test >/dev/null 2>&1
  adb install -t apk/$p/app.apk >/dev/null && adb install -t apk/$p/probe.apk >/dev/null || { echo "EINBAU $v"; continue; }
  sleep 8; adb logcat -c; : > /tmp/ime.txt
  adb shell am instrument -w -r -e ort "$ort" -e min 6 -e class de.familyprojekt.workflowpdf.pro.NativeTippenMessTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1 & t=$!
  while kill -0 $t 2>/dev/null; do adb shell dumpsys input_method >> /tmp/ime.txt 2>/dev/null; sleep 3; done
  adb logcat -d -v time > /tmp/log.txt; grep ERGEBNIS /tmp/log.txt | sed "s/^/BLOCK $v /"
  python3 tools/native/ime-auswerten.py "$v" /tmp/ime.txt /tmp/log.txt
done
