#!/usr/bin/env bash
# Messung auf Zuruf: dieselben Proben mehrmals hintereinander auf einem frischen Emulator, nach jedem roten Durchlauf der Grund (anr-grund.sh).
# Aufruf: run-anr-messung.sh <Durchläufe> [ruhig | kalt | last]
#   kalt = wie die Freigabeprüfung: Gradle baut auf demselben Rechner, der Emulator ist gerade gestartet, ein Durchlauf
#   last = nebenher rechnen auf dem Rechner so viele Schleifen, wie er Kerne hat
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
app=de.familyprojekt.workflowpdf.pro; raus=work/anr; mkdir -p "$raus"; rot=0
python3 tools/native/webview-runtime.py install work/webview-runtime || exit 1
G=$app.NativeGeraeteTest
proben="$app.NativeAppSwitchTest,$G#tippenImCopilotUeberstehtJedenUmbau,$G#tippenImFormularUeberstehtJedenUmbau,$G#scannerUndFremdeAppImVordergrundUeberstehenUmbau"
if [ "${2:-ruhig}" = kalt ]; then
  adb shell 'while true; do date +%T; cat /proc/loadavg; top -b -n1 -m 6 -q 2>/dev/null | cut -c1-110; sleep 3; done' > "$raus/last-kalt.txt" 2>&1 &
  NUR_KLASSEN="$proben" bash tools/native/run-connected.sh; s=$?
  m="${RUNNER_TEMP:-/tmp}/workflow-native-crash.txt"; cp "$m" "$raus/logcat-kalt.txt"
  echo "::notice title=Kalt::Ende $s; Haupt-Faden hing: $(grep -c 'wieder da' "$m")-mal, längstens $(grep -oE 'wieder da nach [0-9]+' "$m" | grep -oE '[0-9]+' | sort -n | tail -1) ms"
  z=$(grep -anE 'not responding|dispatching timed out|focused window' "$m" | tail -1 | cut -d: -f1); [ -n "$z" ] && { echo "--- Mitschnitt vor dem Ende"; head -$((z+5)) "$m" | tail -90 | cut -c1-260; echo "--- Last"; tail -60 "$raus/last-kalt.txt"; }
  exit $s
fi
if [[ "${2:-ruhig}" = *last ]]; then for k in $(seq "$(nproc)"); do (while :; do :; done) & done; trap 'kill $(jobs -p) 2>/dev/null' EXIT; fi
bash tools/native/install-family-share-probe.sh || exit 1
adb install -r -t "$(ls android/app/build/outputs/apk/debug/*.apk | head -1)" || exit 1
adb install -r -t "$(ls android/app/build/outputs/apk/androidTest/debug/*.apk | head -1)" || exit 1
bash tools/native/fremde-dialoge.sh
if [[ "${2:-}" = zeichnen* ]]; then
  adb logcat -c; adb logcat -v time WFP-Messung:I InputDispatcher:W WindowManager:I '*:S' > "$raus/zeichnen.txt" 2>&1 & mit=$!
  timeout 900 adb shell am instrument -w -r -e class $app.NativeZeichnenMessungTest $app.debug.test/androidx.test.runner.AndroidJUnitRunner > "$raus/zeichnen-ergebnis.txt" 2>&1
  sleep 2; kill $mit; grep -aE 'ERGEBNIS|SCHRITT|not responding' "$raus/zeichnen.txt" | sed -E 's/^.*WFP-Messung\([ 0-9]*\): //' | cut -c1-300
  echo "::notice title=Zeichnen $2::$(grep -a 'ERGEBNIS' "$raus/zeichnen.txt" | sed -E 's/^.*ERGEBNIS //' | tr '\n' '|')"
  echo "--- Stapel"; grep -aE 'WFP-Messung' "$raus/zeichnen.txt" | grep -vE 'SCHRITT|ERGEBNIS' | sed -E 's/^.*WFP-Messung\([ 0-9]*\): //' | cut -c1-220 | head -330; tail -12 "$raus/zeichnen-ergebnis.txt"
  grep -q '^OK (1 test' "$raus/zeichnen-ergebnis.txt"; exit
fi
for i in $(seq 1 "$1"); do
  timeout 10 adb logcat -c || true
  adb logcat -v time '*:E' ActivityManager:I ActivityTaskManager:I chromium:W WFP-Geraete:I WFP-Appwechsel:I WFP-Hauptfaden:I InputDispatcher:I WindowManager:I > "$raus/logcat-$i.txt" 2>&1 & mit=$!
  adb shell 'while true; do date +%T; cat /proc/loadavg; top -b -n1 -m 6 -q 2>/dev/null | cut -c1-110; sleep 3; done' > "$raus/last-$i.txt" 2>&1 & last=$!
  start=$SECONDS
  timeout 600 adb shell am instrument -w -r -e listener $app.HauptfadenWaechter -e class "$proben" $app.debug.test/androidx.test.runner.AndroidJUnitRunner > "$raus/ergebnis-$i.txt" 2>&1
  sleep 1; kill $mit $last 2>/dev/null; wait $mit $last 2>/dev/null
  if grep -q '^OK (4 tests)' "$raus/ergebnis-$i.txt"; then echo "::notice title=Durchlauf $i::grün nach $((SECONDS-start)) s; Haupt-Faden hing: $(grep -c 'wieder da' "$raus/logcat-$i.txt")-mal, längstens $(grep -oE 'wieder da nach [0-9]+' "$raus/logcat-$i.txt" | grep -oE '[0-9]+' | sort -n | tail -1) ms"; continue; fi
  rot=$((rot+1)); echo "::warning title=Durchlauf $i ROT::$(grep -aE 'longMsg|shortMsg|AssertionError|Mängel|Copilot ·|Formular ·|Scanner ·|INSTRUMENTATION_RESULT|^Tests run' "$raus/ergebnis-$i.txt" | head -12 | tr '\n' '|' | tr -d '\r' | cut -c1-1500)"
  bash tools/native/anr-grund.sh "$raus/logcat-$i.txt" "Durchlauf $i"
  echo "--- Mitschnitt vor dem Ende, Durchlauf $i"; z=$(grep -anE 'not responding|dispatching timed out|focused window' "$raus/logcat-$i.txt" | tail -1 | cut -d: -f1); [ -n "$z" ] && head -$((z+5)) "$raus/logcat-$i.txt" | tail -70 | cut -c1-260
  echo "--- Last vor dem Ende, Durchlauf $i"; tail -45 "$raus/last-$i.txt"
done
echo "::notice title=Messung::$rot von $1 Durchläufen rot"
[ $rot -eq 0 ]
