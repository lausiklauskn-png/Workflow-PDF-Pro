#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
app=de.familyprojekt.workflowpdf.pro.debug; a=android/app/build/outputs/apk; k=de.familyprojekt.workflowpdf.pro.NativeGeraeteTest; rot=0
[[ "$STAND" != api31* ]] || python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
adb install -r -t "$(ls $a/debug/*.apk | head -1)" && adb install -r -t "$(ls $a/androidTest/debug/*.apk | head -1)" || exit 1
adb shell settings put secure show_ime_with_hard_keyboard 1; sleep 30; adb logcat -G 16M; case "$STAND" in *last) for i in $(seq 1 $(($(nproc) + 2))); do yes > /dev/null & done;; esac
for r in $(case $STAND in *last) echo 1 2;; *) echo 1 2 3 4 5 6 7 8;; esac); do adb logcat -c
  timeout 2100 adb shell am instrument -w -r -e class "$k#tippenImFormularUeberstehtJedenUmbau,$k#tippenImCopilotUeberstehtJedenUmbau,$k#verschluckterBuchstabeFaelltAuf" "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1
  if grep -q '^OK (' /tmp/t.txt; then echo "DURCHGANG $r gruen $(grep '^OK (' /tmp/t.txt)"; else echo "DURCHGANG $r ROT"; rot=1; sed -n '/^There w/,$p' /tmp/t.txt | head -60; tail -3 /tmp/t.txt; fi
  adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p' | grep -E "MANGEL|WEG|TASTATUR nicht|GRENZE|Verbindung neu" | sort | uniq -c
done
adb logcat -d -v time WFP-Geraete:I '*:S' | sed -nE 's/.*WFP-Geraete *\( *[0-9]+\): //p' | cut -c1-200 | head -60; kill $(jobs -p) 2>/dev/null; exit $rot
