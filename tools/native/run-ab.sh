#!/usr/bin/env bash
# Beide Fassungen abwechselnd auf demselben Emulator, je Block 7 min; ungerade Nummern beginnen mit der neuen, gerade mit der alten.
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; sleep 30; adb logcat -G 16M; rot=0; adb shell settings get secure default_input_method
(( $2 % 2 )) && folge="neu alt alt neu neu alt" || folge="alt neu neu alt alt neu"
for v in $folge; do
  adb uninstall $app >/dev/null 2>&1; adb uninstall $app.test >/dev/null 2>&1
  adb install -t apk/$v/app.apk >/dev/null && adb install -t apk/$v/probe.apk >/dev/null || { echo "EINBAU $v fehlgeschlagen"; rot=1; continue; }
  sleep 8; adb logcat -c
  timeout 700 adb shell am instrument -w -r -e ort "$1" -e min 7 -e class de.familyprojekt.workflowpdf.pro.NativeTippenMessTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
  grep -q '^OK (' /tmp/t.txt || { rot=1; sed -n '/^There w/,$p' /tmp/t.txt | head -8; }
  adb logcat -d -v raw WFP-Geraete:I '*:S' | grep ERGEBNIS | sed "s/^/BLOCK $v /"
done; exit $rot
