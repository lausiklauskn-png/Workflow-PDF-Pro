#!/usr/bin/env bash
# Ziehen am Fenster mit Speicherwächter: Rechner, Emulator und App alle 20 s; unter 1,5 GB frei wird abgebrochen, bevor der Rechner stirbt.
set -uo pipefail
app=de.familyprojekt.workflowpdf.pro.debug; ort=$1; v=$2; sleep 30; adb logcat -G 8M; adb shell settings put secure show_ime_with_hard_keyboard 0
adb install -t apk/$v/app.apk >/dev/null && adb install -t apk/$v/probe.apk >/dev/null || exit 1
sleep 8; adb logcat -c; (adb logcat -v time WFP-Geraete:I '*:S' | grep --line-buffered -E 'ERGEBNIS|VERLOREN|VERSCHOBEN|LEEREN|SPUR') & lc=$!
timeout 2100 adb shell am instrument -w -r -e ort "$ort-fenster" -e min 25 -e class de.familyprojekt.workflowpdf.pro.NativeTippenMessTest "$app.test/androidx.test.runner.AndroidJUnitRunner" > /tmp/t.txt 2>&1 & t=$!
s=0; while kill -0 $t 2>/dev/null; do
  frei=$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo); emu=$(ps -eo rss,comm | awk '/qemu/{s+=$1}END{print int(s/1024)}')
  m=$(timeout 15 adb shell dumpsys meminfo $app 2>/dev/null | tr -d '\r'); web=$(timeout 15 adb shell ps -A -o RSS,NAME 2>/dev/null | awk '/webview|sandboxed/{s+=$1}END{print int(s/1024)}')
  echo "SPEICHER t=${s}s rechner_frei=${frei}MB emulator=${emu}MB app_pss=$(echo "$m" | awk '/TOTAL PSS:/{print int($3/1024)}')MB grafik=$(echo "$m" | awk '/Graphics:/{print int($2/1024)}')MB java=$(echo "$m" | awk '/Java Heap:/{print int($3/1024)}')MB nativ=$(echo "$m" | awk '/Native Heap:/{print int($3/1024)}')MB webview_prozesse=${web}MB"
  if [ "$frei" -lt 1500 ]; then echo "ABBRUCH Speicher"; adb shell am force-stop $app; kill $t; break; fi; sleep 20; s=$((s+20)); done
sleep 2; kill $lc 2>/dev/null; sed -n '/^There w/,$p' /tmp/t.txt | head -12; grep '^OK (' /tmp/t.txt
