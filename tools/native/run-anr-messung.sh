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
proben="$app.NativeAppSwitchTest,$G#tippenImCopilotUeberstehtJedenUmbau,$G#tippenImFormularUeberstehtJedenUmbau"
if [ "${2:-ruhig}" = kalt ]; then
  adb shell 'while true; do date +%T; cat /proc/loadavg; top -b -n1 -m 6 -q 2>/dev/null | cut -c1-110; sleep 3; done' > "$raus/last-kalt.txt" 2>&1 &
  NUR_KLASSEN="$proben" bash tools/native/run-connected.sh; s=$?
  m="${RUNNER_TEMP:-/tmp}/workflow-native-crash.txt"; cp "$m" "$raus/logcat-kalt.txt"
  echo "::notice title=Kalt::Ende $s; Haupt-Faden hing: $(grep -c 'wieder da' "$m")-mal, längstens $(grep -oE 'wieder da nach [0-9]+' "$m" | grep -oE '[0-9]+' | sort -n | tail -1) ms"
  z=$(grep -anE 'not responding|dispatching timed out|focused window' "$m" | tail -1 | cut -d: -f1); [ -n "$z" ] && { echo "--- Mitschnitt vor dem Ende"; head -$((z+5)) "$m" | tail -90 | cut -c1-260; echo "--- Last"; tail -60 "$raus/last-kalt.txt"; }
  exit $s
fi
if [[ "${2:-ruhig}" = *last ]]; then for k in $(seq "${SCHLEIFEN:-$(nproc)}"); do (while :; do :; done) & done; trap 'kill $(jobs -p) 2>/dev/null' EXIT; fi
if [[ "${2:-}" = paar* ]]; then
  # Zwei Fassungen abwechselnd auf DEMSELBEN Emulator (A B B A …): Rechner sind verschieden schnell, nur der Vergleich im selben Lauf zählt.
  bash tools/native/fremde-dialoge.sh; A=work/apk/a; B=work/apk/b; CSS=""
  [[ "$2" = paar-abhilfe* ]] && { B=$A; CSS="$(base64 -w0 tools/native/messung-abhilfe.css)"; }
  tot_a=0; tot_b=0; : > "$raus/paar.txt"
  for x in A B B A A B B A A B B A; do
    d=$A; css=""; [ $x = B ] && { d=$B; css="$CSS"; }
    adb uninstall $app.debug >/dev/null 2>&1; adb uninstall $app.debug.test >/dev/null 2>&1
    adb install -t $d/app.apk >/dev/null && adb install -t $d/test.apk >/dev/null || { echo "Installation scheitert"; exit 1; }
    sleep 4; adb logcat -c; adb logcat -v time WFP-Messung:I WindowManager:I '*:S' > "$raus/runde.txt" 2>&1 & mit=$!
    timeout 300 adb shell am instrument -w -r ${css:+-e css64 "$css"} -e class $app.NativeZeichnenMessungTest $app.debug.test/androidx.test.runner.AndroidJUnitRunner > "$raus/ergebnis.txt" 2>&1
    sleep 1; kill $mit; wait $mit 2>/dev/null; ok=ja; grep -q '^OK (1 test' "$raus/ergebnis.txt" || { ok=nein; grep -aE 'longMsg|Error' "$raus/ergebnis.txt" | head -2 | cut -c1-220; adb shell 'wm size reset; wm density reset; settings put system font_scale 1.0'; }
    { echo "RUNDE $x $ok"; grep -aoE 'SCHRITT .*|UEBER5 .*|UEBER45 .*' "$raus/runde.txt"; } | tee -a "$raus/paar.txt"
  done
  python3 - "$raus/paar.txt" "$2" <<'PY'
import re, statistics as st, sys
w = {}; tot = {'A': 0, 'B': 0}; n = {'A': 0, 'B': 0}; x = ''
for z in open(sys.argv[1], errors='replace'):
    if z.startswith('RUNDE'): _, x, ok = z.split(); n[x] += 1; tot[x] += ok == 'nein'
    m = re.match(r'SCHRITT (.+?) · (.+?) (\d+) ms', z)
    if m: w.setdefault(m[1], {'A': [], 'B': []})[x].append(int(m[3]))
aus = ['%s · abgebrochen A %d/%d, B %d/%d' % (sys.argv[2], tot['A'], n['A'], tot['B'], n['B'])]
for f, d in w.items():
    aus.append('PAAR ' + f + ' ' + ' | '.join('%s n=%d Mitte %d größter %d über2 %d über5 %d' % (k, len(l), st.median(l), max(l), sum(v > 2000 for v in l), sum(v >= 5000 for v in l)) for k, l in d.items() if l))
print('\n'.join(aus)); print('::notice title=' + sys.argv[2] + '::' + '%0A'.join(aus))
PY
  exit 0
fi
bash tools/native/install-family-share-probe.sh || exit 1
adb install -r -t "$(ls android/app/build/outputs/apk/debug/*.apk | head -1)" || exit 1
adb install -r -t "$(ls android/app/build/outputs/apk/androidTest/debug/*.apk | head -1)" || exit 1
bash tools/native/fremde-dialoge.sh
if [[ "${2:-}" = zeichnen* ]]; then
  adb logcat -c; adb logcat -v time WFP-Messung:I InputDispatcher:W WindowManager:I '*:S' > "$raus/zeichnen.txt" 2>&1 & mit=$!
  # Jede Runde ein eigener Start: beendet Android die Probe (über 5 s), geht nur der Rest dieser Runde verloren.
  nproc; tot=0; for r in 1 2 3 4; do
    timeout 400 adb shell am instrument -w -r -e class $app.NativeZeichnenMessungTest $app.debug.test/androidx.test.runner.AndroidJUnitRunner > "$raus/zeichnen-ergebnis-$r.txt" 2>&1
    grep -q '^OK (1 test' "$raus/zeichnen-ergebnis-$r.txt" || { tot=$((tot+1)); grep -aE 'shortMsg|longMsg|Error|Exception' "$raus/zeichnen-ergebnis-$r.txt" | head -4; adb shell 'wm size reset; wm density reset; settings put system font_scale 1.0'; }
  done; sleep 2; kill $mit
  python3 - "$raus/zeichnen.txt" "${STAND:-}" "$tot" "${GITHUB_STEP_SUMMARY:-/dev/null}" <<'PY'
import re, statistics, sys
t = open(sys.argv[1], errors='replace').read(); w = {}
for f, n, ms in re.findall(r'SCHRITT (.+?) · (.+?) (\d+) ms', t): w.setdefault(f, []).append(int(ms))
aus = ['Stand %s · von 4 Runden durch Android abgebrochen: %s' % (sys.argv[2], sys.argv[3])]
for f, l in w.items(): aus.append('%s: n=%d Mitte %d, größter %d, über 2 s: %d, über 5 s: %d | %s' % (f, len(l), statistics.median(l), max(l), sum(x > 2000 for x in l), sum(x >= 5000 for x in l), ' '.join(map(str, l))))
aus += re.findall(r'(?:UEBER5|UEBER45) .*', t) + [x[:200] for x in re.findall(r'.*ANR in.*', t)]
print('\n'.join(aus)); print('::notice title=Zeichnen ' + sys.argv[2] + '::' + '%0A'.join(aus)[:3800])
PY
  echo "--- Stapel"; grep -aE 'WFP-Messung' "$raus/zeichnen.txt" | grep -vE 'SCHRITT|ERGEBNIS' | sed -E 's/^.*WFP-Messung\([ 0-9]*\): //' | cut -c1-220 | head -420; exit 0
fi
for i in $(seq 1 "$1"); do
  timeout 10 adb logcat -c || true
  adb logcat -v time '*:E' ActivityManager:I ActivityTaskManager:I InputMethodManagerService:I InputMethodService:I ImeTracker:I chromium:W WFP-Geraete:I WFP-Appwechsel:I WFP-Hauptfaden:I InputDispatcher:I WindowManager:I > "$raus/logcat-$i.txt" 2>&1 & mit=$!
  adb logcat -b events -v time input_focus:I imf_force_reconnect_ime:I wm_relaunch_activity:I wm_set_resumed_activity:I '*:S' > "$raus/fokus-$i.txt" 2>&1 & fokus=$!
  adb shell 'while true; do date +%T; cat /proc/loadavg; top -b -n1 -m 6 -q 2>/dev/null | cut -c1-110; sleep 3; done' > "$raus/last-$i.txt" 2>&1 & last=$!
  start=$SECONDS
  timeout 600 adb shell am instrument -w -r -e listener $app.HauptfadenWaechter -e class "$proben" $app.debug.test/androidx.test.runner.AndroidJUnitRunner > "$raus/ergebnis-$i.txt" 2>&1
  sleep 1; kill $mit $last $fokus 2>/dev/null; wait $mit $last $fokus 2>/dev/null
  if grep -q '^OK (3 tests)' "$raus/ergebnis-$i.txt"; then echo "::notice title=Durchlauf $i::grün nach $((SECONDS-start)) s; Haupt-Faden hing: $(grep -c 'wieder da' "$raus/logcat-$i.txt")-mal, längstens $(grep -oE 'wieder da nach [0-9]+' "$raus/logcat-$i.txt" | grep -oE '[0-9]+' | sort -n | tail -1) ms"; continue; fi
  rot=$((rot+1)); echo "::warning title=Durchlauf $i ROT::$(grep -aE 'longMsg|shortMsg|AssertionError|Mängel|Copilot ·|Formular ·|Scanner ·|INSTRUMENTATION_RESULT|^Tests run' "$raus/ergebnis-$i.txt" | head -12 | tr '\n' '|' | tr -d '\r' | cut -c1-1500)"
  bash tools/native/anr-grund.sh "$raus/logcat-$i.txt" "Durchlauf $i"
  echo "--- Mitschnitt vor dem Ende, Durchlauf $i"; z=$(grep -anE 'not responding|dispatching timed out|focused window' "$raus/logcat-$i.txt" | tail -1 | cut -d: -f1); [ -n "$z" ] && head -$((z+5)) "$raus/logcat-$i.txt" | tail -70 | cut -c1-260
  echo "--- Tastatur, Durchlauf $i"; n=$(grep -an 'ANDROID ZUR TASTATUR' "$raus/logcat-$i.txt" | head -1 | cut -d: -f1); [ -n "$n" ] && head -$n "$raus/logcat-$i.txt" | tail -140 | grep -aE 'WFP-Geraete|InputMethod|ActivityTaskManager|WindowManager|ANTWORTET NICHT|wieder da|ActivityManager.*(ime|input|Kill|died)' | tail -45 | cut -c1-300
  grep -a 'ANDROID ZUR TASTATUR' "$raus/logcat-$i.txt" | grep -oE 'Geraete\([ 0-9]*\)|History #[0-9]+: time=[-0-9]+ [0-9:.]+|reason=[A-Z_0-9]+|editorInfo: inputType=[0-9]+|editorInfo: null' | tr '\n' ' ' | sed 's/History/\n  History/g'; echo
  grep -aE 'RUNDRUF|TASTATUR|Systemschrift|zurück|schmal' "$raus/logcat-$i.txt" | grep -a WFP-Geraete | grep -v 'ANDROID ZUR' | tail -16 | cut -c1-260
  echo "--- Fokus rund ums Schließen, Durchlauf $i"; for z in $(grep -a 'ANDROID ZUR TASTATUR' "$raus/logcat-$i.txt" | grep -oE 'time=[-0-9]+ [0-9:]+[^r]*reason=HIDE_UNSPECIFIED' | grep -oE ' [0-9]{2}:[0-9]{2}:[0-9]{2}' | sort -u); do echo "· geschlossen $z"; grep -an "$z" "$raus/fokus-$i.txt" | head -1 | cut -d: -f1 | while read -r n; do sed -n "$((n>9?n-9:1)),$((n+8))p" "$raus/fokus-$i.txt" | cut -c7-230; done; done
  echo "--- App-Wechsel, Durchlauf $i"; grep -aE 'WFP-Appwechsel|ActivityTaskManager.*(START|Displayed)|familienakte|intentresolver' "$raus/logcat-$i.txt" | head -45 | cut -c1-330
  echo "--- Last vor dem Ende, Durchlauf $i"; tail -15 "$raus/last-$i.txt"
done
echo "::notice title=Messung::$rot von $1 Durchläufen rot"
[ $rot -eq 0 ]
