#!/usr/bin/env bash
# je Block 6 min; jeder Aufruf: App-Daten leer, neuer Prozess, vier Starte
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; adb logcat -G 16M; k=$1; aus=0; an=0
v=neu
  adb uninstall $app >/dev/null 2>&1; adb uninstall $app.test >/dev/null 2>&1; ok=0
  for n in 1 2 3; do timeout 90 adb install -t apk/$v/app.apk >/dev/null && timeout 90 adb install -t apk/$v/probe.apk >/dev/null && ok=1 && break; sleep 10; done; [ $ok = 1 ] || { echo EINBAU fehlgeschlagen; exit 1; }
  sleep 5; ende=$((SECONDS+2000)); m=0
  while [ $SECONDS -lt $ende ]; do k=$((k+1)); w=(aus krank immer); v=${w[$((k%3))]}; adb shell pm clear $app >/dev/null; adb logcat -c
    timeout 240 adb shell am instrument -w -r -e nr $((k/3)) -e modus $((k%3)) -e class de.familyprojekt.workflowpdf.pro.NativeErstTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
    grep -q '^OK (' /tmp/t.txt || { echo "BLOCK $v ohne OK"; tail -4 /tmp/t.txt; }
    timeout 60 adb logcat -d -v time WFP-Geraete:I WPP-Tastatur:I '*:S' | sed -E 's/I\/WFP-Geraete *\( *[0-9]+\): //' > /tmp/k.txt
    grep -E " BEFUND |WPP-Tastatur" /tmp/k.txt | sed "s/^/BLOCK $v /" | cut -c1-900
    if grep -q "BEFUND ZWEITER" /tmp/k.txt && [ $m -lt 3 ]; then m=$((m+1)); echo "=== MITSCHRIFT $v"; cut -c1-3200 /tmp/k.txt | grep -vE "TASTATUR offen" | tail -80; fi
  done
