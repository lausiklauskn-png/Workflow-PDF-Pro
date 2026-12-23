#!/usr/bin/env bash
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; adb logcat -G 16M; (( $1 % 2 )) && folge="neu alt alt neu neu alt alt neu" || folge="alt neu neu alt alt neu neu alt"
for v in $folge; do
  adb uninstall $app >/dev/null 2>&1; adb uninstall $app.test >/dev/null 2>&1; ok=0
  for n in 1 2 3; do timeout 90 adb install -t apk/$v/app.apk >/dev/null && timeout 90 adb install -t apk/$v/probe.apk >/dev/null && ok=1 && break; sleep 10; done; [ $ok = 1 ] || { echo "EINBAU $v fehlgeschlagen"; continue; }
  adb shell settings put secure show_ime_with_hard_keyboard 1; sleep 5; adb logcat -c
  timeout 900 adb shell am instrument -w -r -e min 10 -e class de.familyprojekt.workflowpdf.pro.NativeSpaetTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
  grep -q '^OK (' /tmp/t.txt || { echo "BLOCK $v ohne OK"; sed -n '/^There w/,$p' /tmp/t.txt | head -8; tail -4 /tmp/t.txt; }
  timeout 60 adb logcat -d -v time WFP-Geraete:I '*:S' > /tmp/l.txt; sed -E 's/I\/WFP-Geraete *\( *[0-9]+\): //' /tmp/l.txt > /tmp/k.txt
  grep -E " (ERGEBNIS|BEFUND|ABGEBROCHEN)" /tmp/k.txt | sed "s/^/BLOCK $v /"
  for z in $(grep -n " LAGE " /tmp/k.txt | grep -v "nach Antippen" | cut -d: -f1 | head -4); do echo "=== MITSCHRIFT $v"; sed -n "$((z>25?z-25:1)),$((z+22))p" /tmp/k.txt | cut -c1-3200; done
done
