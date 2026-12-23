#!/usr/bin/env bash
# je Block 6 min; jeder Aufruf: App-Daten leer, neuer Prozess, vier Starte
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; adb logcat -G 16M; (( $1 % 2 )) && folge="neu alt alt neu" || folge="alt neu neu alt"; k=0
for v in $folge; do
  adb uninstall $app >/dev/null 2>&1; adb uninstall $app.test >/dev/null 2>&1; ok=0
  for n in 1 2 3; do timeout 90 adb install -t apk/$v/app.apk >/dev/null && timeout 90 adb install -t apk/$v/probe.apk >/dev/null && ok=1 && break; sleep 10; done; [ $ok = 1 ] || { echo "EINBAU $v fehlgeschlagen"; continue; }
  sleep 5; ende=$((SECONDS+360)); m=0
  while [ $SECONDS -lt $ende ]; do k=$((k+1)); adb shell pm clear $app >/dev/null; adb logcat -c
    timeout 240 adb shell am instrument -w -r -e nr $k -e class de.familyprojekt.workflowpdf.pro.NativeErstTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
    grep -q '^OK (' /tmp/t.txt || { echo "BLOCK $v ohne OK"; tail -4 /tmp/t.txt; }
    timeout 60 adb logcat -d -v time WFP-Geraete:I '*:S' | sed -E 's/I\/WFP-Geraete *\( *[0-9]+\): //' > /tmp/k.txt
    grep " BEFUND " /tmp/k.txt | sed "s/^/BLOCK $v /" | cut -c1-900
    if grep -q "BEFUND ZWEITER" /tmp/k.txt && [ $m -lt 3 ]; then m=$((m+1)); echo "=== MITSCHRIFT $v"; cut -c1-3200 /tmp/k.txt | grep -vE "TASTATUR offen" | tail -80; fi
  done
done
